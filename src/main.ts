import './style.css';
import {
  FOODS, FOOD_BY_ID, CATEGORIES, MEAL_TYPES, MEAL_TYPE_LABEL,
  autoMealType, mealNutrition, nutritionFor, catComment, greeting, calibratePortionLabel,
  type Food, type Meal, type MealFood, type MealType, type Category, type Nutrition,
} from './data';
import { brandMark, catSVG } from './cat';
import { icon } from './icons';
import {
  APP_VERSION, dateKey, startOfDay, addDays, formatTime, formatDayHeading, freshState,
  loadState, saveState, importState, exportPayload, normalizeState, uid,
  MIN_TARGET, MAX_TARGET, type AppState,
} from './store';

type Tab = 'today' | 'diary' | 'profile';
type SheetMode = 'pick' | 'search' | 'analyzing' | 'recognized' | 'confirm';
type CategoryFilter = '全部' | Category;
type Candidate = { foodId: string | null; prompt: string; score: number; probability: number };

interface Draft {
  mode: SheetMode;
  type: MealType;
  foods: MealFood[];
  photo: boolean;
  candidates: Candidate[];
  topNonFood: boolean;
  error: string;
  progress: number | null;
  progressStage: string;
}

interface SheetState {
  draft: Draft;
  searchFrom: 'pick' | 'confirm';
  query: string;
  category: CategoryFilter;
}

interface ConfirmDialog {
  kind: 'delete-meal' | 'clear-data';
  mealId?: string;
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const modalRoot = document.querySelector<HTMLDivElement>('#modal-root')!;
const toastRoot = document.querySelector<HTMLDivElement>('#toast-root')!;

let state: AppState = loadState();
let currentTab: Tab = 'today';
let sheet: SheetState | null = null;
let confirmDialog: ConfirmDialog | null = null;
let toastTimer: number | null = null;
let installPrompt: InstallPromptEvent | null = null;
let worker: Worker | null = null;
let activeJob: string | null = null;
let lastPhotoFile: File | null = null;
let lastFocus: HTMLElement | null = null;
let lastRenderedDay = dateKey(Date.now());
let renderedModalFocus: { action: string; foodId?: string; delta?: string } | null = null;

const VOLUME_UNITS = new Set(['杯', '瓶', '罐', '盒']);
const numberFormat = new Intl.NumberFormat('en-US');
const nf = (n: number): string => numberFormat.format(n);
const esc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (ch) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string
));
const kcalFor = (food: Food, servings = 1): number => Math.round((food.kcal * food.serving * servings) / 100);
const portionText = (servings: number): string => calibratePortionLabel(servings);
const gramsFor = (food: Food, servings: number): number => Math.round(food.serving * servings);
const baseUrl = (): string => new URL('./', window.location.href).href;

function servingText(food: Food): string {
  return `${food.serving}${VOLUME_UNITS.has(food.unit) ? 'ml' : 'g'}`;
}

function sumNutrition(meals: Meal[]): Nutrition {
  const total: Nutrition = { kcal: 0, protein: 0, carb: 0, fat: 0 };
  for (const meal of meals) {
    const n = mealNutrition(meal);
    total.kcal += n.kcal;
    total.protein += n.protein;
    total.carb += n.carb;
    total.fat += n.fat;
  }
  return {
    kcal: Math.round(total.kcal),
    protein: Math.round(total.protein * 10) / 10,
    carb: Math.round(total.carb * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
  };
}

function todaysMeals(ts = Date.now()): Meal[] {
  const key = dateKey(ts);
  return state.meals.filter((m) => dateKey(m.at) === key);
}

function reactionFor(meal: Meal, consumedAfter: number): { comment: string; expression: string } {
  if (meal.comment && meal.expression) return { comment: meal.comment, expression: meal.expression };
  return catComment(meal.foods, mealNutrition(meal).kcal, state.target - consumedAfter, state.target);
}

function foodsSummary(foods: MealFood[], withQuantities = true): string {
  return foods.map((item) => {
    const food = FOOD_BY_ID.get(item.id);
    if (!food) return '';
    const qty = withQuantities && item.servings !== 1 ? ` ×${item.servings}` : '';
    return `${food.name}${qty}`;
  }).filter(Boolean).join('、');
}

function foodEmojis(foods: MealFood[]): string {
  const seen = new Set<string>();
  const chips: string[] = [];
  for (const item of foods) {
    const food = FOOD_BY_ID.get(item.id);
    if (!food || seen.has(food.emoji) || chips.length >= 2) continue;
    seen.add(food.emoji);
    chips.push(`<span class="emoji-chip" aria-hidden="true">${food.emoji}</span>`);
  }
  return chips.join('');
}

function persist(message = '没有存上，请检查浏览器存储空间'): boolean {
  const saved = saveState(state);
  if (!saved.ok) showToast(message);
  return saved.ok;
}

function updateState(mutator: () => void): void {
  const before = state;
  mutator();
  const saved = saveState(state);
  if (!saved.ok) {
    state = before;
    showToast('没存上：浏览器存储不可用或空间不足，请先导出备份');
  }
}

function computeStreak(): number {
  const days = new Set(state.meals.map((m) => dateKey(m.at)));
  let cursor = startOfDay(Date.now());
  if (!days.has(dateKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (days.has(dateKey(cursor)) && streak < 4000) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function weeklyDays(now = Date.now()): Array<{ ts: number; key: string; label: string; meals: Meal[]; kcal: number }> {
  const start = startOfDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(start, i - 6);
    const key = dateKey(ts);
    const meals = state.meals.filter((m) => dateKey(m.at) === key);
    const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(ts).getDay()];
    return { ts, key, label: i === 6 ? '今天' : weekday, meals, kcal: sumNutrition(meals).kcal };
  });
}

function favoriteFood(days = 30): { food: Food; count: number } | null {
  const since = Date.now() - days * 86_400_000;
  const counts = new Map<string, number>();
  for (const meal of state.meals) {
    if (meal.at < since) continue;
    for (const item of meal.foods) counts.set(item.id, (counts.get(item.id) ?? 0) + item.servings);
  }
  let bestId = '';
  let best = 0;
  for (const [id, count] of counts) {
    if (count > best) { best = count; bestId = id; }
  }
  const food = FOOD_BY_ID.get(bestId);
  return food ? { food, count: best } : null;
}

function quickFoods(): Food[] {
  const since = Date.now() - 30 * 86_400_000;
  const recent: string[] = [];
  for (const meal of state.meals) {
    if (meal.at < since) continue;
    for (const item of meal.foods) {
      if (!recent.includes(item.id)) recent.push(item.id);
    }
    if (recent.length >= 5) break;
  }
  const ids = recent.length >= 3 ? recent.slice(0, 5) : ['rice', 'tomato_egg', 'boiled_egg', 'latte', 'apple'];
  return ids.map((id) => FOOD_BY_ID.get(id)).filter((f): f is Food => Boolean(f)).slice(0, 5);
}

/* ─────────────────────────────  Shell & tabs  ───────────────────────────── */

function tabButton(tab: Tab, label: string, iconName: 'sun' | 'book' | 'user'): string {
  const active = currentTab === tab;
  return `<button class="nav-link ${active ? 'is-active' : ''}" data-action="tab" data-tab="${tab}" ${active ? 'aria-current="page"' : ''}>${icon(iconName)}<span>${label}</span></button>`;
}

function render(): void {
  lastRenderedDay = dateKey(Date.now());
  app.innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <button class="brand" data-action="tab" data-tab="today" aria-label="饭团卡路里 · 回到今天">
          ${brandMark(38)}
          <span class="brand-copy"><span class="brand-name">饭团卡路里</span><span class="brand-tag">把饭记明白</span></span>
        </button>
        <nav class="desktop-nav" aria-label="主导航">
          ${tabButton('today', '今天', 'sun')}
          ${tabButton('diary', '账本', 'book')}
          ${tabButton('profile', '我的', 'user')}
          <button class="btn btn-primary btn-sm" data-action="open-sheet">${icon('plus')}记一餐</button>
        </nav>
        <div class="top-actions">
          <span class="privacy-pill">${icon('shield')}<span>照片不上传</span></span>
          <button class="icon-btn" data-action="share" aria-label="分享饭团给朋友">${icon('share')}</button>
        </div>
      </div>
    </header>
    <main class="page" id="main">${currentTab === 'today' ? todayHTML() : currentTab === 'diary' ? diaryHTML() : profileHTML()}</main>
    <nav class="tabbar" aria-label="底部导航">
      <button class="tab-item ${currentTab === 'today' ? 'is-active' : ''}" data-action="tab" data-tab="today" ${currentTab === 'today' ? 'aria-current="page"' : ''}>${icon('sun')}<span>今天</span></button>
      <button class="tab-item ${currentTab === 'diary' ? 'is-active' : ''}" data-action="tab" data-tab="diary" ${currentTab === 'diary' ? 'aria-current="page"' : ''}>${icon('book')}<span>账本</span></button>
      <button class="tab-add" data-action="open-sheet" aria-label="记一餐">${icon('plus')}<span>记一餐</span></button>
      <button class="tab-item ${currentTab === 'profile' ? 'is-active' : ''}" data-action="tab" data-tab="profile" ${currentTab === 'profile' ? 'aria-current="page"' : ''}>${icon('user')}<span>我的</span></button>
    </nav>`;
}

/* ─────────────────────────────  Today  ───────────────────────────── */

function todayHTML(): string {
  const now = Date.now();
  const meals = todaysMeals(now);
  const totals = sumNutrition(meals);
  const remaining = state.target - totals.kcal;
  const lastMeal = meals[0];
  const consumedAfterLast = lastMeal ? sumNutrition(meals.filter((m) => m.at <= lastMeal.at)).kcal : totals.kcal;
  const reaction = lastMeal ? reactionFor(lastMeal, consumedAfterLast) : null;
  const expression = reaction?.expression ?? 'idle';
  const emptyComment = state.meals.length === 0
    ? '我是饭团。把饭给我看一眼，本喵帮你算，不评判你。'
    : '今天还没开饭。慢慢来，想吃什么先给我看看。';
  const bubble = reaction?.comment ?? emptyComment;
  const isOver = remaining < 0;
  const consumedPct = Math.min(100, Math.round((totals.kcal / state.target) * 100));
  const headPrefix = totals.kcal === 0 ? '今天还能吃' : isOver ? '今天超出' : '今天还剩';
  const headNumber = totals.kcal === 0 ? state.target : Math.abs(remaining);
  const subline = totals.kcal === 0
    ? '不用一次记完美，先把第一口饭给饭团看看。'
    : isOver
      ? `目标 ${nf(state.target)} 大卡 · 别自责，下一顿清淡点就好。`
      : `目标 ${nf(state.target)} 大卡 · 已记 ${nf(totals.kcal)} 大卡 · ${meals.length} 餐`;
  const quick = quickFoods();
  const streak = computeStreak();
  const week = weeklyDays(now);
  const daysWithFood = week.filter((d) => d.kcal > 0);
  const weekAverage = daysWithFood.length ? Math.round(daysWithFood.reduce((a, d) => a + d.kcal, 0) / daysWithFood.length) : 0;
  const fav = favoriteFood(30);

  const quickHTML = quick.map((food) => `
    <button class="quick-chip" data-action="quick-add" data-food-id="${food.id}" aria-label="记一份${esc(food.name)}">
      <span class="quick-emoji" aria-hidden="true">${food.emoji}</span>
      <span class="quick-name">${esc(food.name)}</span>
      <span class="quick-kcal">${kcalFor(food)}</span>
    </button>`).join('');

  const timelineHTML = meals.length
    ? `<div class="meal-list">${meals.map((meal) => mealCard(meal)).join('')}</div>`
    : `<div class="empty-card">
         <div class="empty-art">${catSVG('idle')}</div>
         <h3>今天还没有记录</h3>
         <p>第一餐，不用算得很精确。拍张照让饭团猜猜，或者直接搜菜名。</p>
         <button class="btn btn-primary" data-action="open-sheet">${icon('camera')}记第一餐</button>
       </div>`;

  return `
    <section class="hero-card" aria-labelledby="today-title">
      <div class="hero-head">
        <div class="eyebrow"><span class="eyebrow-dot"></span>${esc(formatDayHeading(now))} · ${greeting(now)}</div>
        <h1 id="today-title" class="hero-title">
          <span class="hero-prefix">${headPrefix}</span>
          <span class="hero-line"><span class="hero-big ${isOver ? 'is-over' : ''}">${nf(headNumber)}</span><span class="hero-unit">大卡</span></span>
        </h1>
        <p class="hero-sub">${esc(subline)}</p>
      </div>
      <div class="hero-stage">
        <div class="speech-bubble">${esc(bubble)}</div>
        <div class="hero-cat" data-expression="${expression}">${catSVG(expression)}</div>
      </div>
      <div class="hero-stats">
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${state.target}" aria-valuenow="${totals.kcal}" aria-label="今日已记热量">
          <div class="progress-fill ${isOver ? 'is-over' : ''}" style="width:${consumedPct}%"></div>
        </div>
        <div class="progress-meta"><span>已记 <strong>${nf(totals.kcal)}</strong> 大卡</span><span>目标 ${nf(state.target)} 大卡</span></div>
        <div class="macro-row">
          <span class="macro-chip"><i class="dot dot-protein"></i>蛋白质 <strong>${totals.protein}g</strong></span>
          <span class="macro-chip"><i class="dot dot-carb"></i>碳水 <strong>${totals.carb}g</strong></span>
          <span class="macro-chip"><i class="dot dot-fat"></i>脂肪 <strong>${totals.fat}g</strong></span>
        </div>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" data-action="open-sheet">${icon('camera')}给饭团看一餐</button>
        <button class="btn btn-ghost" data-action="open-sheet-search">${icon('search')}直接搜食物</button>
      </div>
    </section>

    <div class="home-grid">
      <div class="home-main">
        <section class="section quick-section" aria-labelledby="quick-title">
          <div class="section-head">
            <h2 id="quick-title">一键记</h2>
            <span class="section-note">常吃的，先帮你放这儿</span>
          </div>
          <div class="quick-row">${quickHTML}</div>
        </section>

        <section class="section" aria-labelledby="today-log-title">
          <div class="section-head">
            <h2 id="today-log-title">今天的账本</h2>
            <span class="section-note">${meals.length ? `${meals.length} 餐 · 共 ${nf(totals.kcal)} 大卡` : '每一顿都算数'}</span>
          </div>
          ${timelineHTML}
        </section>
      </div>

      <aside class="home-aside" aria-label="饭团的观察">
        <section class="side-card pattern-card">
          <div class="side-title-row"><span class="side-kicker">饭团的观察</span>${icon('sparkles')}</div>
          <div class="observe-list">
            <div class="observe-item"><span class="observe-label">连续记账</span><strong>${streak}<small> 天</small></strong></div>
            <div class="observe-item"><span class="observe-label">近 7 天日均</span><strong>${weekAverage ? nf(weekAverage) : '—'}<small>${weekAverage ? ' 大卡' : ''}</small></strong><em>${daysWithFood.length ? `${daysWithFood.length} 天有记录` : '还没开始'}</em></div>
            <div class="observe-item"><span class="observe-label">最近常吃</span><strong class="observe-food">${fav ? `${fav.food.emoji} ${esc(fav.food.name)}` : '还没发现'}</strong><em>${fav ? '最近 30 天' : '多记几顿，本喵就懂了'}</em></div>
          </div>
          <button class="text-link" data-action="tab" data-tab="diary">去看完整账本 ${icon('chevron-right')}</button>
        </section>

        <section class="side-card tip-card">
          <div class="side-title-row"><span class="side-kicker">记准一点的小窍门</span>${icon('info')}</div>
          <ol class="tip-list">
            <li><strong>拍整盘：</strong>从上方拍，把整碗饭都放进取景框。</li>
            <li><strong>混合菜：</strong>先选最像的，再「加一道」补齐。</li>
            <li><strong>不确定：</strong>直接搜菜名，份量用 − / ＋ 调到大概。</li>
          </ol>
        </section>
      </aside>
    </div>
    <p class="page-footnote">${icon('shield')} 所有记录只保存在这台设备 · 食物热量为常见参考值估算</p>`;
}

function mealCard(meal: Meal): string {
  const totals = mealNutrition(meal);
  const key = dateKey(meal.at);
  const dayMeals = state.meals.filter((m) => dateKey(m.at) === key).sort((a, b) => a.at - b.at);
  let consumed = 0;
  for (const m of dayMeals) {
    consumed += mealNutrition(m).kcal;
    if (m.id === meal.id) break;
  }
  const reaction = reactionFor(meal, consumed);
  return `
    <article class="meal-card">
      <div class="meal-emojis">${foodEmojis(meal.foods)}</div>
      <div class="meal-main">
        <div class="meal-top">
          <span class="meal-type meal-type--${meal.type}">${MEAL_TYPE_LABEL[meal.type]}</span>
          <time>${formatTime(meal.at)}</time>
          ${meal.photo ? '<span class="mini-tag">识图</span>' : ''}
        </div>
        <div class="meal-foods">${esc(foodsSummary(meal.foods))}</div>
        <p class="meal-comment">「${esc(reaction.comment)}」</p>
      </div>
      <div class="meal-side">
        <strong>${nf(totals.kcal)}</strong><span>大卡</span>
        <button class="icon-btn subtle" data-action="ask-delete-meal" data-meal-id="${esc(meal.id)}" aria-label="删除这一餐">${icon('trash')}</button>
      </div>
    </article>`;
}

/* ─────────────────────────────  Diary  ───────────────────────────── */

function diaryHTML(): string {
  const week = weeklyDays();
  const total = sumNutrition(state.meals);
  const days = new Set(state.meals.map((m) => dateKey(m.at)));
  const daysWithFood = week.filter((d) => d.kcal > 0);
  const average = daysWithFood.length ? Math.round(daysWithFood.reduce((a, d) => a + d.kcal, 0) / daysWithFood.length) : 0;
  const maxValue = Math.max(state.target, ...week.map((d) => d.kcal), 1);
  const targetPct = Math.min(100, (state.target / maxValue) * 100);
  const streak = computeStreak();

  const bars = week.map((day) => {
    const pct = day.kcal > 0 ? Math.max(4, Math.round((day.kcal / maxValue) * 100)) : 0;
    const over = day.kcal > state.target;
    return `<div class="bar-col ${day.label === '今天' ? 'is-today' : ''}" title="${esc(formatDayHeading(day.ts))}：${nf(day.kcal)} 大卡">
      <span class="bar-value">${day.kcal > 0 ? nf(day.kcal) : ''}</span>
      <div class="bar-track"><div class="bar-fill ${over ? 'is-over' : ''}" style="height:${pct}%"></div></div>
      <span class="bar-label">${day.label}</span>
    </div>`;
  }).join('');

  const groups: string[] = [];
  const displayMeals = state.meals.slice(0, 150);
  let currentKey = '';
  let groupMeals: Meal[] = [];
  const flushGroup = () => {
    if (!currentKey || groupMeals.length === 0) return;
    const first = groupMeals[0];
    const dayTotal = sumNutrition(state.meals.filter((m) => dateKey(m.at) === currentKey));
    const diff = dayTotal.kcal - state.target;
    const badge = diff > 0
      ? `<span class="day-badge is-over">超出 ${nf(diff)} 大卡</span>`
      : `<span class="day-badge">还能吃 ${nf(Math.abs(diff))} 大卡</span>`;
    groups.push(`<section class="day-group">
      <div class="day-heading">
        <h3>${esc(formatDayHeading(first.at))}</h3>
        <div class="day-meta"><span>共 ${nf(dayTotal.kcal)} 大卡</span>${badge}</div>
      </div>
      <div class="meal-list meal-list--compact">${groupMeals.map((meal) => diaryMealRow(meal)).join('')}</div>
    </section>`);
  };
  for (const meal of displayMeals) {
    const key = dateKey(meal.at);
    if (key !== currentKey) {
      flushGroup();
      currentKey = key;
      groupMeals = [];
    }
    groupMeals.push(meal);
  }
  flushGroup();

  const empty = `<div class="empty-card empty-card--wide">
      <div class="empty-art">${catSVG('idle')}</div>
      <h3>账本还是空的</h3>
      <p>记下第一餐之后，这里会出现每天的进度、近 7 天的节奏，还有你最近常吃什么。</p>
      <button class="btn btn-primary" data-action="open-sheet">${icon('camera')}记第一餐</button>
    </div>`;

  return `
    <section class="page-heading">
      <div>
        <div class="eyebrow"><span class="eyebrow-dot"></span>账本</div>
        <h1>每一顿都算数，<em>但不评判你。</em></h1>
        <p>不用追求每天都刚刚好。有记录，就已经比昨天更清楚一点。</p>
      </div>
      <button class="btn btn-primary" data-action="open-sheet">${icon('plus')}记一餐</button>
    </section>

    <div class="diary-top">
      <section class="card chart-card" aria-labelledby="week-title">
        <div class="card-head">
          <div><h2 id="week-title">近 7 天</h2><p class="card-sub">柱子代表每天记下的热量，横线是你的目标。</p></div>
          <span class="legend"><i></i>目标 ${nf(state.target)} 大卡</span>
        </div>
        <div class="week-chart" role="img" aria-label="近七天每日热量柱状图">
          <div class="chart-area">
            <div class="target-line" style="bottom:calc(22px + 104px * ${targetPct / 100})"><span>目标</span></div>
            ${bars}
          </div>
        </div>
        <div class="chart-stats">
          <div><span>近 7 天日均</span><strong>${average ? nf(average) : '—'}<small>${average ? ' 大卡' : ''}</small></strong><em>${daysWithFood.length ? `${daysWithFood.length} 天有记录` : '等你的第一顿'}</em></div>
          <div><span>连续记账</span><strong>${streak}<small> 天</small></strong><em>断了也没关系，回来就好</em></div>
          <div><span>累计记录</span><strong>${nf(state.meals.length)}<small> 餐</small></strong><em>总计 ${nf(total.kcal)} 大卡</em></div>
        </div>
      </section>
    </div>

    <section class="diary-list" aria-labelledby="logs-title">
      <div class="section-head"><h2 id="logs-title">每一餐</h2><span class="section-note">${days.size} 天 · ${state.meals.length} 条记录</span></div>
      ${state.meals.length ? groups.join('') : empty}
      ${state.meals.length > 150 ? `<p class="load-note">页面只显示最近 150 条，全部 ${state.meals.length} 条记录仍保存在本机，也会完整导出。</p>` : ''}
    </section>
    <p class="page-footnote">${icon('shield')} 记录只在这台设备上 · 换设备前记得在「我的」里导出备份</p>`;
}

function diaryMealRow(meal: Meal): string {
  const n = mealNutrition(meal);
  return `
    <article class="diary-row">
      <span class="diary-emoji" aria-hidden="true">${foodEmojis(meal.foods)}</span>
      <div class="diary-main">
        <div class="meal-top"><span class="meal-type meal-type--${meal.type}">${MEAL_TYPE_LABEL[meal.type]}</span><time>${formatTime(meal.at)}</time>${meal.photo ? '<span class="mini-tag">识图</span>' : ''}</div>
        <div class="meal-foods">${esc(foodsSummary(meal.foods))}</div>
      </div>
      <strong class="diary-kcal">${nf(n.kcal)}<small> 大卡</small></strong>
      <button class="icon-btn subtle" data-action="ask-delete-meal" data-meal-id="${esc(meal.id)}" aria-label="删除这一餐">${icon('trash')}</button>
    </article>`;
}

/* ─────────────────────────────  Profile  ───────────────────────────── */

function profileHTML(): string {
  const standalone = window.matchMedia?.('(display-mode: standalone)')?.matches
    || (navigator as unknown as { standalone?: boolean }).standalone === true;
  return `
    <section class="page-heading page-heading--profile">
      <div>
        <div class="eyebrow"><span class="eyebrow-dot"></span>我的</div>
        <h1>饭团的小窝</h1>
        <p>一只嘴硬心软、算账很认真的小猫。你可以把这里当成一个只属于你的饮食小本子。</p>
      </div>
    </section>

    <section class="profile-hero card">
      <div class="profile-cat">${catSVG('idle')}</div>
      <div class="profile-copy">
        <span class="side-kicker">认识一下</span>
        <h2>我是饭团，<br>不催你，也不骂你。</h2>
        <p>我记性一般，所以每一顿都要你确认一下。但记下来的，我会好好收着：只收在这台设备里。</p>
        <div class="profile-actions">
          <button class="btn btn-primary btn-sm" data-action="share">${icon('share')}把饭团分享给朋友</button>
          <a class="btn btn-ghost btn-sm" href="https://github.com/junci003/fantuan-calorie/issues" target="_blank" rel="noopener">${icon('heart')}提建议</a>
        </div>
      </div>
    </section>

    <div class="settings-grid">
      <section class="card setting-card" aria-labelledby="target-title">
        <div class="setting-icon">${icon('target')}</div>
        <h2 id="target-title">每日目标</h2>
        <p class="card-sub">只是一条参考线，不是必须吃满的任务。</p>
        <div class="target-control">
          <button class="round-btn" data-action="target-adjust" data-delta="-50" aria-label="每日目标减 50 大卡" ${state.target <= MIN_TARGET ? 'disabled' : ''}>${icon('minus')}</button>
          <div class="target-value"><strong>${nf(state.target)}</strong><span>大卡 / 天</span></div>
          <button class="round-btn" data-action="target-adjust" data-delta="50" aria-label="每日目标加 50 大卡" ${state.target >= MAX_TARGET ? 'disabled' : ''}>${icon('plus')}</button>
        </div>
        <div class="preset-row">
          ${[1500, 1800, 2100].map((v) => `<button class="chip-btn ${state.target === v ? 'is-active' : ''}" data-action="target-set" data-value="${v}" aria-pressed="${state.target === v}">${nf(v)}</button>`).join('')}
          <span class="field-note">可调范围 ${nf(MIN_TARGET)}–${nf(MAX_TARGET)}</span>
        </div>
      </section>

      <section class="card setting-card" aria-labelledby="install-title">
        <div class="setting-icon setting-icon--green">${icon('download')}</div>
        <h2 id="install-title">装到桌面</h2>
        <p class="card-sub">装成 App 后，从桌面图标打开，离线也能记账。第一次识图需要联网下载约 40 MB 的模型与运行时。</p>
        ${standalone
          ? '<div class="installed-note">✓ 你已经在用桌面版饭团啦</div>'
          : `<button class="btn btn-secondary btn-sm" data-action="install">${icon('download')}添加到主屏幕</button>
             <p class="field-note">iPhone：Safari 分享 → 添加到主屏幕；Android / Chrome：菜单 → 安装应用。</p>`}
      </section>

      <section class="card setting-card" aria-labelledby="data-title">
        <div class="setting-icon setting-icon--butter">${icon('shield')}</div>
        <h2 id="data-title">数据与备份</h2>
        <p class="card-sub">记录只存在这个浏览器里，不会自动同步。换手机或清缓存前，先导出一份。</p>
        <div class="button-row">
          <button class="btn btn-secondary btn-sm" data-action="export">${icon('download')}导出备份</button>
          <button class="btn btn-secondary btn-sm" data-action="import">${icon('upload')}导入备份</button>
        </div>
        <input id="import-input" type="file" accept="application/json,.json" hidden>
        <p class="field-note">导入会覆盖当前数据。备份文件是普通 JSON，可以用文本编辑器打开。</p>
      </section>

      <section class="card setting-card" aria-labelledby="about-title">
        <div class="setting-icon setting-icon--coral">${icon('camera')}</div>
        <h2 id="about-title">照片识图是怎么工作的</h2>
        <p class="card-sub">识图在手机浏览器里完成：照片不会上传到任何服务器，也不会被保存。</p>
        <ul class="fact-list">
          <li>首次识图会下载约 40 MB 的本机模型与运行时，之后由浏览器缓存。</li>
          <li>它只给几个候选菜名，份量由你确认；混合菜可以再加一道。</li>
          <li>认不出、断网或图片不是食物时，随时可以退回搜菜名。</li>
        </ul>
        <p class="field-note">识图模型：MobileCLIP-S0（Apple，Xenova ONNX 转换）。</p>
      </section>
    </div>

    <section class="card disclaimer-card" aria-labelledby="disclaimer-title">
      <div class="side-title-row"><h2 id="disclaimer-title">${icon('info')}关于热量数字</h2></div>
      <p>饭团给出的热量和营养都是<strong>估算值</strong>：食物数据是常见营养参考值的整理，每份克数是日常估算，识别结果也可能认错。它只用于帮你做日常饮食记录，不能替代医生、营养师或任何医疗建议。如果你有疾病、孕期、进食障碍或特殊饮食需求，请以专业人士的意见为准。</p>
      <div class="danger-row">
        <button class="text-btn text-btn--danger" data-action="ask-clear-data">${icon('trash')}清空全部记录</button>
        <span class="version">饭团卡路里 v${APP_VERSION} · 本地优先</span>
      </div>
    </section>
    <p class="page-footnote">${icon('heart')} 把日子过明白，比把每一顿算到小数点更重要。</p>`;
}

/* ─────────────────────────────  Sheet  ───────────────────────────── */

function newDraft(mode: SheetMode = 'pick'): Draft {
  return { mode, type: autoMealType(), foods: [], photo: false, candidates: [], topNonFood: false, error: '', progress: null, progressStage: '' };
}

function openSheet(options: { mode?: SheetMode; foodId?: string } = {}): void {
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  activeJob = null;
  const draft = newDraft(options.mode ?? 'pick');
  if (options.foodId) {
    const food = FOOD_BY_ID.get(options.foodId);
    if (food) {
      draft.foods = [{ id: food.id, servings: 1 }];
      draft.mode = 'confirm';
    }
  }
  sheet = { draft, searchFrom: 'confirm', query: '', category: '全部' };
  renderModal();
}

function closeSheet(): void {
  activeJob = null;
  sheet = null;
  lastPhotoFile = null;
  modalRoot.innerHTML = '';
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  else document.querySelector<HTMLElement>('[data-action="open-sheet"]')?.focus();
}

function openConfirmDialog(dialog: ConfirmDialog): void {
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  confirmDialog = dialog;
  renderModal();
}

function closeConfirmDialog(): void {
  confirmDialog = null;
  modalRoot.innerHTML = '';
  if (lastFocus && lastFocus.isConnected) lastFocus.focus();
}

function modalBackdropHTML(inner: string, centred = false): string {
  return `<div class="overlay ${centred ? 'overlay--dialog' : ''}" data-action="backdrop">
      ${inner}
    </div>`;
}

function renderModal(focus?: { action: string; foodId?: string; delta?: string }): void {
  if (confirmDialog) {
    const isClear = confirmDialog.kind === 'clear-data';
    modalRoot.innerHTML = modalBackdropHTML(`
      <section class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="dialog-desc" tabindex="-1">
        <div class="dialog-icon ${isClear ? 'is-danger' : ''}">${icon(isClear ? 'trash' : 'trash')}</div>
        <h2 id="dialog-title">${isClear ? '清空全部记录？' : '删掉这一餐？'}</h2>
        <p id="dialog-desc">${isClear ? '所有餐食记录和每日目标都会清空，无法撤销。建议先导出备份。' : '这一餐会从账本里移除，无法撤销。'}</p>
        <div class="dialog-actions">
          <button class="btn btn-ghost" data-action="dialog-cancel" data-autofocus>先不删</button>
          <button class="btn btn-danger" data-action="dialog-confirm">${isClear ? '确认清空' : '确认删除'}</button>
        </div>
      </section>`, true);
    focusInModal();
    return;
  }
  if (!sheet) {
    modalRoot.innerHTML = '';
    return;
  }
  renderedModalFocus = focus ?? null;
  const draft = sheet.draft;
  let title = '记一餐';
  let showBack = false;
  let body = '';
  let footer = '';
  switch (draft.mode) {
    case 'pick':
      title = '记一餐'; body = pickHTML(); footer = ''; break;
    case 'search':
      title = '搜一道食物'; showBack = true; body = searchHTML(); footer = searchFooterHTML(); break;
    case 'analyzing':
      title = '饭团在看这盘饭'; body = analyzingHTML(); footer = ''; break;
    case 'recognized':
      title = '饭团看到了什么'; body = recognizedHTML(); footer = ''; break;
    case 'confirm':
      title = '确认这一餐'; body = confirmHTML(); footer = confirmFooterHTML(); break;
  }
  modalRoot.innerHTML = modalBackdropHTML(`
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
      <header class="sheet-head">
        ${showBack ? `<button class="icon-btn sheet-back" data-action="sheet-back" aria-label="返回上一步">${icon('arrow-left')}</button>` : '<span class="sheet-head-spacer"></span>'}
        <h2 id="sheet-title">${title}</h2>
        <button class="icon-btn" data-action="close-sheet" aria-label="关闭">${icon('x')}</button>
      </header>
      <div class="sheet-body">${body}</div>
      ${footer}
    </section>`);
  focusInModal();
}

function focusInModal(): void {
  const root = modalRoot.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  if (!root) return;
  if (renderedModalFocus) {
    const { action, foodId, delta } = renderedModalFocus;
    let selector = `[data-action="${action}"]`;
    if (foodId) selector += `[data-food-id="${CSS.escape(foodId)}"]`;
    if (delta) selector += `[data-delta="${delta}"]`;
    const target = root.querySelector<HTMLElement>(selector);
    if (target && !(target as HTMLButtonElement).disabled) {
      target.focus({ preventScroll: true });
      return;
    }
  }
  const auto = root.querySelector<HTMLElement>('[data-autofocus], #food-search-input');
  if (auto) {
    auto.focus({ preventScroll: true });
    return;
  }
  root.focus({ preventScroll: true });
}

function photoInputsHTML(): string {
  return `<input id="photo-camera-input" type="file" accept="image/*" capture="environment" hidden>
    <input id="photo-album-input" type="file" accept="image/*" hidden>`;
}

function pickHTML(): string {
  const quick = quickFoods().slice(0, 4);
  return `${photoInputsHTML()}
    <div class="pick-intro">
      <p class="sheet-lead">怎么记这一餐，你说了算。</p>
    </div>
    <div class="pick-grid">
      <div class="pick-card pick-card--photo">
        <span class="pick-badge">Beta</span>
        <div class="pick-icon">${icon('camera')}</div>
        <h3>给饭团看照片</h3>
        <p>拍一张餐盘照，本喵猜猜是什么菜。我认不全的时候，你得帮我改一改。</p>
        <div class="pick-actions">
          <button class="btn btn-primary btn-sm" data-action="pick-camera" data-autofocus>${icon('camera')}拍一张</button>
          <button class="btn btn-secondary btn-sm" data-action="pick-album">${icon('image')}从相册选</button>
        </div>
        <p class="pick-note">${icon('shield')}照片只在本机识别，不上传、不保存</p>
      </div>
      <button class="pick-card pick-card--search" data-action="pick-search">
        <div class="pick-icon pick-icon--green">${icon('search')}</div>
        <h3>直接搜食物</h3>
        <p>知道菜名最快。内置 ${FOODS.length} 种常见中餐、外卖、饮料和水果，搜一下就能记。</p>
        <span class="pick-link">去搜索 ${icon('chevron-right')}</span>
      </button>
    </div>
    <div class="pick-quick">
      <div class="mini-head"><span>常吃的，直接点</span><span class="mini-note">按一份算，下一步可以调份量</span></div>
      <div class="quick-row">
        ${quick.map((food) => `<button class="quick-chip" data-action="quick-add" data-food-id="${food.id}"><span class="quick-emoji">${food.emoji}</span><span class="quick-name">${esc(food.name)}</span><span class="quick-kcal">${kcalFor(food)}</span></button>`).join('')}
      </div>
    </div>
    <p class="sheet-hint">${icon('info')}识图只会给候选菜名，份量由你决定。本喵不评价你的身材，只记录你吃下的东西。</p>`;
}

function analyzingHTML(): string {
  const draft = sheet!.draft;
  const pct = draft.progress;
  return `
    <div class="analyzing">
      <div class="analyzing-art">${catSVG('thinking')}<span class="scan-ring" aria-hidden="true"></span></div>
      <h3>让本喵仔细看看……</h3>
      <p class="analyzing-status" id="analyze-status">${esc(analyzingStatus(draft))}</p>
      <div class="analyze-progress" role="progressbar" aria-label="识图进度" aria-valuemin="0" aria-valuemax="100" ${pct === null ? '' : `aria-valuenow="${pct}"`}>
        <div class="analyze-progress-fill ${pct === null ? 'is-indeterminate' : ''}" id="analyze-progress-fill" style="width:${pct ?? 36}%"></div>
      </div>
      <button class="btn btn-ghost btn-sm" data-action="cancel-analyze">先不看了，直接搜</button>
      <p class="sheet-hint">${icon('shield')}照片只在这台设备上处理，不会上传。首次使用需要下载约 40 MB 的识图模型与运行时（浏览器会缓存）。</p>
    </div>`;
}

function analyzingStatus(draft: Draft): string {
  if (draft.progressStage === 'look') return '模型准备好了，正在看这盘饭……';
  if (draft.progress === null) return '正在叫醒饭团的鼻子……';
  if (draft.progressStage === 'weights') return `正在下载识图模型 ${draft.progress}%（仅首次）`;
  if (draft.progressStage === 'ready') return '模型准备好了，正在看这盘饭……';
  return `正在准备识图组件 ${draft.progress}%……`;
}

function recognizedHTML(): string {
  const draft = sheet!.draft;
  const input = photoInputsHTML();
  if (draft.error) {
    return `${input}
      <div class="recognize-state">
        <div class="recognize-state-art">${catSVG('comfort')}</div>
        <h3>本喵这次没看清</h3>
        <p>${esc(draft.error)}。可以直接搜菜名，或者换一张更清楚、更近一点的照片再试。</p>
        <div class="button-row button-row--center">
          ${lastPhotoFile ? `<button class="btn btn-primary btn-sm" data-action="retry-photo">${icon('refresh')}再试一次</button>` : ''}
          <button class="btn btn-secondary btn-sm" data-action="pick-album">${icon('image')}换一张照片</button>
          <button class="btn btn-ghost btn-sm" data-action="recognized-search">${icon('search')}直接搜食物</button>
        </div>
      </div>`;
  }
  const foodCandidates = draft.candidates.filter((c) => c.foodId && FOOD_BY_ID.has(c.foodId)).slice(0, 3);
  if (draft.topNonFood || foodCandidates.length === 0) {
    return `${input}
      <div class="recognize-state">
        <div class="recognize-state-art">${catSVG('thinking')}</div>
        <h3>这张……好像不是吃的？</h3>
        <p>本喵只认得餐盘里的东西。如果是一张食物照片，可能拍得有点远；也可以直接搜菜名来记。</p>
        <div class="button-row button-row--center">
          <button class="btn btn-primary btn-sm" data-action="pick-album">${icon('image')}换一张照片</button>
          <button class="btn btn-ghost btn-sm" data-action="recognized-search">${icon('search')}直接搜食物</button>
        </div>
      </div>`;
  }
  const candidateButtons = foodCandidates.map((candidate, index) => {
    const food = FOOD_BY_ID.get(candidate.foodId!)!;
    return `<button class="candidate ${index === 0 ? 'candidate--top' : ''}" data-action="choose-candidate" data-food-id="${food.id}" ${index === 0 ? 'data-autofocus' : ''}>
      <span class="candidate-emoji" aria-hidden="true">${food.emoji}</span>
      <span class="candidate-copy">
        <span class="candidate-name">${esc(food.name)}</span>
        <span class="candidate-meta">约 ${kcalFor(food)} 大卡 / ${servingText(food)}</span>
      </span>
      <span class="candidate-tag">${index === 0 ? '最像' : '备选'}</span>
    </button>`;
  }).join('');
  return `${input}
    <div class="recognized">
      <div class="recognized-head">
        <div class="recognized-art">${catSVG('thinking')}</div>
        <div>
          <p class="sheet-lead">本喵第一眼看像——</p>
          <p class="sheet-hint sheet-hint--tight">只是候选，不一定准。选一个最像的，份量下一步再调。</p>
        </div>
      </div>
      <div class="candidate-list">${candidateButtons}</div>
      <div class="recognized-actions">
        <button class="btn btn-ghost btn-sm" data-action="recognized-search">${icon('search')}都不对？搜菜名</button>
        <button class="btn btn-ghost btn-sm" data-action="pick-album">${icon('image')}换一张</button>
      </div>
      <p class="sheet-hint">${icon('info')}识图目前是 Beta，混合菜或相近菜可能认错。你确认的份量才会被记下来。</p>
    </div>`;
}

function searchResultsHTML(): string {
  if (!sheet) return '';
  const q = sheet.query.trim().toLowerCase();
  const foods = FOODS.filter((food) => {
    if (sheet!.category !== '全部' && food.cat !== sheet!.category) return false;
    if (!q) return true;
    const haystack = `${food.name} ${food.aliases.join(' ')} ${food.cat}`.toLowerCase();
    return haystack.includes(q);
  });
  if (foods.length === 0) {
    return `<div class="search-empty">${icon('search')}<h3>没找到「${esc(sheet.query.trim())}」</h3><p>试试搜「米饭」「鸡蛋」「奶茶」或换一种叫法。目前内置 ${FOODS.length} 种常见食物，菜名会慢慢加。</p></div>`;
  }
  const selected = new Set(sheet.draft.foods.map((f) => f.id));
  return foods.map((food) => {
    const isSelected = selected.has(food.id);
    return `<button class="food-row ${isSelected ? 'is-selected' : ''}" data-action="add-food" data-food-id="${food.id}">
      <span class="food-emoji" aria-hidden="true">${food.emoji}</span>
      <span class="food-copy"><strong>${esc(food.name)}</strong><small>${food.cat} · 每份 ${servingText(food)} · ${kcalFor(food)} 大卡</small></span>
      <span class="food-row-add" aria-hidden="true">${isSelected ? icon('check') : icon('plus')}</span>
    </button>`;
  }).join('');
}

function searchFooterHTML(): string {
  const draft = sheet!.draft;
  const total = mealNutrition(draft).kcal;
  const count = draft.foods.length;
  return `<div class="sheet-footer" id="search-footer">
      <div class="footer-sum"><span>已选 <strong>${count}</strong> 项</span><strong>${nf(total)} 大卡</strong></div>
      <button class="btn btn-primary" data-action="search-done" ${count === 0 ? 'disabled' : ''}>${sheet!.searchFrom === 'confirm' ? '加好了' : '好了，去确认'} ${icon('chevron-right')}</button>
    </div>`;
}

function searchHTML(): string {
  const catButtons = CATEGORIES.map((cat) => `<button class="chip-btn ${sheet!.category === cat ? 'is-active' : ''}" data-action="filter-cat" data-cat="${cat}" aria-pressed="${sheet!.category === cat}">${cat}</button>`).join('');
  return `
    <div class="search-bar">
      ${icon('search')}
      <input id="food-search-input" type="search" placeholder="搜白米饭、番茄炒蛋、奶茶…" value="${esc(sheet!.query)}" autocomplete="off" enterkeyhint="search" aria-label="搜索食物">
      ${sheet!.query ? `<button class="search-clear" data-action="clear-search" aria-label="清空搜索">${icon('x')}</button>` : ''}
    </div>
    <div class="cat-chips" role="group" aria-label="按分类筛选">${catButtons}</div>
    <div class="food-results" id="food-results">${searchResultsHTML()}</div>`;
}

function refreshSearchResults(): void {
  if (!sheet || sheet.draft.mode !== 'search') return;
  const results = document.getElementById('food-results');
  if (results) results.innerHTML = searchResultsHTML();
  const footer = document.getElementById('search-footer');
  if (footer) footer.outerHTML = searchFooterHTML();
  const clear = document.querySelector<HTMLElement>('.search-clear');
  const input = document.getElementById('food-search-input') as HTMLInputElement | null;
  if (!clear && input && input.value) {
    input.insertAdjacentHTML('afterend', `<button class="search-clear" data-action="clear-search" aria-label="清空搜索">${icon('x')}</button>`);
  } else if (clear && input && !input.value) {
    clear.remove();
  }
}

function confirmHTML(): string {
  const draft = sheet!.draft;
  const total = mealNutrition(draft);
  const todayBefore = sumNutrition(todaysMeals()).kcal;
  const remainingAfter = state.target - todayBefore - total.kcal;
  const reaction = catComment(draft.foods, total.kcal, remainingAfter, state.target);
  const rows = draft.foods.map((item) => {
    const food = FOOD_BY_ID.get(item.id);
    if (!food) return '';
    const n = nutritionFor(food, item.servings);
    return `<div class="confirm-row">
      <span class="confirm-emoji" aria-hidden="true">${food.emoji}</span>
      <div class="confirm-copy">
        <strong>${esc(food.name)}</strong>
        <small>${portionText(item.servings)} · ${gramsFor(food, item.servings)}${VOLUME_UNITS.has(food.unit) ? 'ml' : 'g'} · ${Math.round(n.kcal)} 大卡</small>
      </div>
      <div class="stepper">
        <button class="round-btn round-btn--sm" data-action="portion" data-food-id="${food.id}" data-delta="-0.5" aria-label="${item.servings <= 0.5 ? '去掉' : '减少'}${esc(food.name)}">${icon('minus')}</button>
        <span class="stepper-value">${item.servings === 0.5 ? '半份' : `${item.servings} 份`}</span>
        <button class="round-btn round-btn--sm" data-action="portion" data-food-id="${food.id}" data-delta="0.5" aria-label="增加${esc(food.name)}" ${item.servings >= 5 ? 'disabled' : ''}>${icon('plus')}</button>
      </div>
    </div>`;
  }).join('');
  return `
    <div class="confirm-summary">
      <div>
        <span class="mini-label">这一餐合计</span>
        <strong class="confirm-kcal">${nf(total.kcal)}<small> 大卡</small></strong>
      </div>
      <div class="confirm-macros"><span>蛋白 ${total.protein}g</span><span>碳水 ${total.carb}g</span><span>脂肪 ${total.fat}g</span></div>
    </div>
    <div class="confirm-foods">${rows}</div>
    <button class="add-more-btn" data-action="confirm-add-more">${icon('plus')}再加一道菜</button>
    <div class="meal-type-block">
      <span class="mini-label">算作哪一餐？</span>
      <div class="segmented" role="group" aria-label="选择餐次">
        ${MEAL_TYPES.map((t) => `<button class="seg-btn ${draft.type === t.id ? 'is-active' : ''}" data-action="set-meal-type" data-type="${t.id}" aria-pressed="${draft.type === t.id}">${t.label}</button>`).join('')}
      </div>
    </div>
    <div class="confirm-cat">
      <div class="mini-cat">${catSVG(reaction.expression)}</div>
      <p><span>饭团说</span>${esc(reaction.comment)}</p>
    </div>
    ${draft.photo ? '<p class="sheet-hint">' + icon('camera') + '含照片识别结果，已由你确认。</p>' : ''}`;
}

function confirmFooterHTML(): string {
  const draft = sheet!.draft;
  const total = mealNutrition(draft).kcal;
  return `<div class="sheet-footer">
      <div class="footer-sum"><span>记下这一餐</span><strong>${nf(total)} 大卡</strong></div>
      <button class="btn btn-primary" data-action="save-meal" ${draft.foods.length === 0 ? 'disabled' : ''}>${icon('check')}记下来</button>
    </div>`;
}

/* ─────────────────────────────  Actions  ───────────────────────────── */

function switchTab(tab: Tab): void {
  if (currentTab === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  currentTab = tab;
  render();
  window.scrollTo({ top: 0 });
}

function adjustTarget(delta: number): void {
  const next = Math.min(MAX_TARGET, Math.max(MIN_TARGET, state.target + delta));
  if (next === state.target) return;
  updateState(() => { state.target = next; });
  render();
  const sel = delta < 0 ? '[data-action="target-adjust"][data-delta="-50"]' : '[data-action="target-adjust"][data-delta="50"]';
  document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
}

function setTarget(value: number): void {
  updateState(() => { state.target = value; });
  render();
  showToast(`每日目标设为 ${nf(value)} 大卡`);
}

function searchFoods(): void {
  if (!sheet) return;
  sheet.draft.mode = 'search';
  sheet.query = '';
  sheet.category = '全部';
  sheet.searchFrom = 'pick';
  renderModal();
}

function clearSearch(): void {
  if (!sheet) return;
  sheet.query = '';
  const input = document.getElementById('food-search-input') as HTMLInputElement | null;
  if (input) { input.value = ''; input.focus(); }
  refreshSearchResults();
}

function backTo(mode: 'pick' | 'confirm'): void {
  if (!sheet) return;
  sheet.draft.mode = mode;
  sheet.draft.error = '';
  renderModal();
}

function addFood(id: string, from: 'quick' | 'search' | 'candidate'): void {
  const food = FOOD_BY_ID.get(id);
  if (!food || !sheet) return;
  const draft = sheet.draft;
  const existing = draft.foods.find((f) => f.id === id);
  if (existing) existing.servings = Math.min(5, existing.servings + 1);
  else draft.foods.push({ id, servings: 1 });
  if (from === 'candidate') {
    draft.photo = true;
    draft.mode = 'confirm';
    renderModal();
  } else if (from === 'search') {
    refreshSearchResults();
  } else {
    draft.mode = 'confirm';
    renderModal();
  }
}

function filterCategory(cat: CategoryFilter): void {
  if (!sheet) return;
  sheet.category = cat;
  document.querySelectorAll<HTMLElement>('.cat-chips [data-action="filter-cat"]').forEach((btn) => {
    const active = btn.dataset.cat === cat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  refreshSearchResults();
}

function changePortion(id: string, delta: number): void {
  if (!sheet) return;
  const draft = sheet.draft;
  const item = draft.foods.find((f) => f.id === id);
  if (!item) return;
  const next = Math.round((item.servings + delta) * 4) / 4;
  if (next < 0.5) draft.foods = draft.foods.filter((f) => f.id !== id);
  else item.servings = Math.min(5, next);
  if (draft.foods.length === 0) {
    draft.mode = 'pick';
    renderModal();
    return;
  }
  renderModal({ action: 'portion', foodId: id, delta: String(delta) });
}

function saveDraftMeal(): void {
  if (!sheet) return;
  const draft = sheet.draft;
  if (draft.foods.length === 0) return;
  const at = Date.now();
  const todayBefore = sumNutrition(todaysMeals(at)).kcal;
  const total = mealNutrition(draft).kcal;
  const remainingAfter = state.target - todayBefore - total;
  const reaction = catComment(draft.foods, total, remainingAfter, state.target);
  const meal: Meal = {
    id: uid(),
    at,
    type: draft.type,
    foods: draft.foods.map((f) => ({ id: f.id, servings: f.servings })),
    comment: reaction.comment,
    expression: reaction.expression,
  };
  if (draft.photo) meal.photo = true;
  state.meals.unshift(meal);
  state.meals.sort((a, b) => b.at - a.at);
  const saved = saveState(state);
  sheet = null;
  activeJob = null;
  lastPhotoFile = null;
  modalRoot.innerHTML = '';
  currentTab = 'today';
  render();
  window.scrollTo({ top: 0 });
  if (saved.ok) showToast(`记好啦 · 这顿 ${nf(total)} 大卡`);
  else showToast('这餐已记在页面上，但浏览器存储不可用，刷新会丢。请尽快导出备份');
}

function askDeleteMeal(id: string): void {
  if (!state.meals.some((m) => m.id === id)) return;
  openConfirmDialog({ kind: 'delete-meal', mealId: id });
}

function deleteMeal(id: string): void {
  updateState(() => { state.meals = state.meals.filter((m) => m.id !== id); });
  closeConfirmDialog();
  render();
  showToast('删掉了这一餐');
}

function clearAllData(): void {
  updateState(() => { state = freshState(); });
  closeConfirmDialog();
  currentTab = 'profile';
  render();
  showToast('已清空，所有的记录都重新开始了');
}

/* ─────────────────────────────  Photo analysis  ───────────────────────────── */

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./vision.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = onWorkerMessage;
    worker.onerror = () => {
      if (activeJob) handleAnalyzeFailure(activeJob, '识图组件没有成功加载');
      try { worker?.terminate(); } catch { /* ignore */ }
      worker = null;
    };
  }
  return worker;
}

function onWorkerMessage(event: MessageEvent): void {
  const data = event.data;
  if (!data || !sheet) return;
  const draft = sheet.draft;
  if (data.type === 'progress') {
    if (draft.mode !== 'analyzing') return;
    draft.progress = typeof data.pct === 'number' ? data.pct : draft.progress;
    draft.progressStage = data.stage || draft.progressStage;
    const fill = document.getElementById('analyze-progress-fill');
    const status = document.getElementById('analyze-status');
    if (status) status.textContent = analyzingStatus(draft);
    if (fill) {
      fill.classList.remove('is-indeterminate');
      fill.style.width = `${draft.progress ?? 36}%`;
    }
  } else if (data.type === 'stage' && data.id === activeJob) {
    draft.progressStage = data.stage || draft.progressStage;
    const status = document.getElementById('analyze-status');
    if (status) status.textContent = analyzingStatus(draft);
  } else if (data.type === 'result' && data.id === activeJob) {
    activeJob = null;
    draft.candidates = Array.isArray(data.results) ? data.results : [];
    draft.topNonFood = Boolean(draft.candidates[0] && draft.candidates[0].foodId === null);
    draft.mode = 'recognized';
    draft.error = '';
    renderModal();
  } else if (data.type === 'error' && data.id === activeJob) {
    handleAnalyzeFailure(data.id, '识图模型没有运行成功');
  }
}

function handleAnalyzeFailure(jobId: string, message: string): void {
  if (jobId !== activeJob || !sheet) return;
  activeJob = null;
  const draft = sheet.draft;
  draft.mode = 'recognized';
  draft.candidates = [];
  draft.error = message;
  renderModal();
}

function loadWorkerFor(base: string): Worker {
  const w = getWorker();
  try { w.postMessage({ type: 'warmup', baseUrl: base }); } catch { /* classify also initializes */ }
  return w;
}

async function compressImage(file: File): Promise<string> {
  const maxSide = 1024;
  let source: ImageBitmap | HTMLImageElement;
  let width = 0;
  let height = 0;
  let objectUrl = '';
  try {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
  } catch {
    objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode failed'));
        el.src = objectUrl;
      });
      source = img;
      width = img.naturalWidth;
      height = img.naturalHeight;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  if (!width || !height) throw new Error('empty image');
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if ('close' in source && typeof source.close === 'function') source.close();
  return canvas.toDataURL('image/jpeg', 0.86);
}

async function analyzeFile(file: File): Promise<void> {
  if (!sheet) return;
  if (!file.type.startsWith('image/')) {
    showToast('请选一张图片（JPG、PNG 或 WebP）');
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    showToast('这张照片超过 20 MB，换一张小一点的试试');
    return;
  }
  lastPhotoFile = file;
  const draft = sheet.draft;
  const jobId = uid();
  activeJob = jobId;
  draft.mode = 'analyzing';
  draft.progress = null;
  draft.progressStage = '';
  draft.candidates = [];
  draft.error = '';
  draft.topNonFood = false;
  renderModal();
  try {
    const dataUrl = await compressImage(file);
    if (!sheet || activeJob !== jobId) return;
    const w = loadWorkerFor(baseUrl());
    w.postMessage({ type: 'classify', id: jobId, dataUrl, baseUrl: baseUrl() });
  } catch (err) {
    const friendly = err instanceof Error && /decode|image/i.test(err.message) ? '这张图片没能打开，换一张 JPG 或 PNG 试试' : '这张图片处理失败了，换一张试试';
    handleAnalyzeFailure(jobId, friendly);
  }
}

function cancelAnalyze(): void {
  if (!sheet) return;
  activeJob = null;
  sheet.draft.mode = 'search';
  sheet.searchFrom = 'pick';
  sheet.query = '';
  sheet.category = '全部';
  renderModal();
}

/* ─────────────────────────────  Dialogs, toasts, sharing, data  ───────────────────────────── */

function showToast(message: string): void {
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastRoot.innerHTML = `<div class="toast">${icon('check')}<span>${esc(message)}</span></div>`;
  toastTimer = window.setTimeout(() => {
    toastRoot.innerHTML = '';
    toastTimer = null;
  }, 3600);
}

async function shareApp(): Promise<void> {
  const data = {
    title: '饭团卡路里',
    text: '把饭给猫看一眼，热量就记好了。照片不上传的本地优先卡路里小本子。',
    url: baseUrl(),
  };
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  await copyText(data.url, '链接已复制，去分享给朋友吧');
}

async function copyText(text: string, successMessage: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
      return;
    }
  } catch { /* fall through */ }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) { showToast(successMessage); return; }
  } catch { /* fall through */ }
  showToast(`链接：${text}`);
}

function exportData(): void {
  try {
    const blob = new Blob([exportPayload(state)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fantuan-backup-${dateKey(Date.now())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(`已导出 ${state.meals.length} 条记录`);
  } catch {
    showToast('导出没有成功，请换个浏览器再试');
  }
}

async function importData(file: File): Promise<void> {
  if (file.size > 4 * 1024 * 1024) {
    showToast('备份文件超过 4 MB，无法导入');
    return;
  }
  let text = '';
  try {
    text = await file.text();
  } catch {
    showToast('备份文件读取失败');
    return;
  }
  const result = importState(text);
  if (!result.ok) {
    showToast(result.error);
    return;
  }
  state = result.state;
  saveState(state);
  render();
  showToast(`已导入 ${state.meals.length} 条记录${result.dropped ? `，跳过 ${result.dropped} 条无法识别的旧记录` : ''}`);
}

async function installApp(): Promise<void> {
  if (installPrompt) {
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      if (choice.outcome === 'accepted') showToast('装好啦，以后从桌面打开饭团吧');
      else render();
    } catch {
      showToast('在浏览器菜单里选「添加到主屏幕 / 安装应用」');
    }
    return;
  }
  showToast('在浏览器菜单里选「添加到主屏幕 / 安装应用」；iPhone 用 Safari 的分享菜单');
}

/* ─────────────────────────────  Events  ───────────────────────────── */

document.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (action === 'backdrop') {
    if (event.target !== target) return;
    if (confirmDialog) closeConfirmDialog();
    else if (sheet) closeSheet();
    return;
  }
  switch (action) {
    case 'tab': {
      const tab = target.dataset.tab;
      if (tab === 'today' || tab === 'diary' || tab === 'profile') switchTab(tab);
      break;
    }
    case 'open-sheet': openSheet(); break;
    case 'open-sheet-search': if (!sheet) openSheet({ mode: 'search' }); if (sheet) { sheet.searchFrom = 'pick'; renderModal(); } break;
    case 'quick-add': {
      const id = target.dataset.foodId;
      if (!id) break;
      if (sheet) { addFood(id, 'quick'); } else { openSheet({ foodId: id }); }
      break;
    }
    case 'pick-search': searchFoods(); break;
    case 'pick-camera': document.getElementById('photo-camera-input')?.click(); break;
    case 'pick-album': document.getElementById('photo-album-input')?.click(); break;
    case 'sheet-back': if (sheet) backTo(sheet.searchFrom === 'confirm' ? 'confirm' : 'pick'); break;
    case 'close-sheet': closeSheet(); break;
    case 'add-food': if (target.dataset.foodId) addFood(target.dataset.foodId, 'search'); break;
    case 'filter-cat': if (target.dataset.cat) filterCategory(target.dataset.cat as CategoryFilter); break;
    case 'clear-search': clearSearch(); break;
    case 'search-done':
      if (!sheet || sheet.draft.foods.length === 0) break;
      sheet.draft.mode = 'confirm';
      renderModal();
      break;
    case 'choose-candidate': if (target.dataset.foodId) addFood(target.dataset.foodId, 'candidate'); break;
    case 'recognized-search': {
      if (!sheet) break;
      sheet.draft.mode = 'search';
      sheet.searchFrom = 'pick';
      sheet.query = '';
      sheet.category = '全部';
      renderModal();
      break;
    }
    case 'retry-photo': if (lastPhotoFile) void analyzeFile(lastPhotoFile); break;
    case 'cancel-analyze': cancelAnalyze(); break;
    case 'portion': if (target.dataset.foodId) changePortion(target.dataset.foodId, Number(target.dataset.delta || 0)); break;
    case 'confirm-add-more': {
      if (!sheet) break;
      sheet.draft.mode = 'search';
      sheet.searchFrom = 'confirm';
      sheet.query = '';
      sheet.category = '全部';
      renderModal();
      break;
    }
    case 'set-meal-type': {
      if (!sheet) break;
      const type = target.dataset.type;
      if (!MEAL_TYPES.some((t) => t.id === type)) break;
      sheet.draft.type = type as MealType;
      renderModal();
      const btn = modalRoot.querySelector<HTMLElement>(`[data-action="set-meal-type"][data-type="${type}"]`);
      btn?.focus({ preventScroll: true });
      break;
    }
    case 'save-meal': saveDraftMeal(); break;
    case 'ask-delete-meal': {
      const id = target.dataset.mealId;
      if (id) askDeleteMeal(id);
      break;
    }
    case 'target-adjust': adjustTarget(Number(target.dataset.delta || 0)); break;
    case 'target-set': {
      const value = Number(target.dataset.value);
      if ([1500, 1800, 2100].includes(value) && value !== state.target) setTarget(value);
      break;
    }
    case 'install': void installApp(); break;
    case 'export': exportData(); break;
    case 'import': document.getElementById('import-input')?.click(); break;
    case 'share': void shareApp(); break;
    case 'dialog-cancel': closeConfirmDialog(); break;
    case 'dialog-confirm': {
      const dialog = confirmDialog;
      if (!dialog) break;
      if (dialog.kind === 'delete-meal' && dialog.mealId) deleteMeal(dialog.mealId);
      else if (dialog.kind === 'clear-data') clearAllData();
      break;
    }
    case 'ask-clear-data': openConfirmDialog({ kind: 'clear-data' }); break;
    default: break;
  }
});

document.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement | null;
  if (target?.id === 'food-search-input' && sheet) {
    sheet.query = target.value;
    sheet.category = '全部';
    document.querySelectorAll<HTMLElement>('.cat-chips [data-action="filter-cat"]').forEach((btn) => {
      const active = btn.dataset.cat === '全部';
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    refreshSearchResults();
    target.focus();
  }
});

document.addEventListener('change', (event) => {
  const target = event.target as HTMLInputElement | null;
  if (!target) return;
  if (target.id === 'photo-camera-input' || target.id === 'photo-album-input') {
    const file = target.files?.[0];
    target.value = '';
    if (file) void analyzeFile(file);
  } else if (target.id === 'import-input') {
    const file = target.files?.[0];
    target.value = '';
    if (file) void importData(file);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (confirmDialog) { closeConfirmDialog(); return; }
    if (sheet) { closeSheet(); return; }
  }
  if (event.key !== 'Tab') return;
  const root = modalRoot.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  if (!root) return;
  const focusable = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.offsetParent !== null || el.id === 'food-search-input');
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
});

/* ─────────────────────────────  Boot  ───────────────────────────── */

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event as InstallPromptEvent;
  if (currentTab === 'profile' && !sheet && !confirmDialog) render();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  showToast('饭团已经装到桌面啦');
  if (currentTab === 'profile') render();
});

function onVisibilityChange(): void {
  if (document.visibilityState !== 'visible') return;
  if (dateKey(Date.now()) !== lastRenderedDay && !sheet && !confirmDialog) render();
}
document.addEventListener('visibilitychange', onVisibilityChange);
window.setInterval(() => {
  if (!sheet && !confirmDialog && dateKey(Date.now()) !== lastRenderedDay) render();
}, 30_000);

window.addEventListener('error', (event) => {
  // A last-resort guard: keep a damaged page from becoming a blank white screen.
  console.error('fantuan runtime error', event.error);
});

render();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('./sw.js', document.baseURI), { scope: new URL('./', document.baseURI).href })
      .then(() => { /* offline shell ready */ })
      .catch((err) => { console.warn('service worker registration failed', err); });
  });
}
