import { FOOD_BY_ID, MEAL_TYPES, type Meal, type MealFood, type MealType } from './data';

export const STORAGE_KEY = 'fantuan-calorie-state-v1';
export const DEFAULT_TARGET = 1800;
export const MIN_TARGET = 1000;
export const MAX_TARGET = 5000;
export const APP_VERSION = '0.1.0';

export interface AppState {
  version: 1;
  target: number;
  meals: Meal[];
  createdAt: number;
}

export function freshState(): AppState {
  return { version: 1, target: DEFAULT_TARGET, meals: [], createdAt: Date.now() };
}

export function uid(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch { /* fallback below */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const numeric = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (!numeric(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function normalizeFoods(raw: unknown): MealFood[] {
  if (!Array.isArray(raw)) return [];
  const out: MealFood[] = [];
  for (const item of raw.slice(0, 24)) {
    if (!isRecord(item) || typeof item.id !== 'string' || !FOOD_BY_ID.has(item.id)) continue;
    if (!numeric(item.servings)) continue;
    const servings = Math.round(clampNumber(item.servings, 0.25, 10, 1) * 4) / 4;
    const existing = out.find((f) => f.id === item.id);
    if (existing) existing.servings = Math.min(10, existing.servings + servings);
    else out.push({ id: item.id, servings });
  }
  return out;
}

function normalizeMeal(raw: unknown): Meal | null {
  if (!isRecord(raw)) return null;
  const foods = normalizeFoods(raw.foods);
  if (foods.length === 0) return null;
  const at = numeric(raw.at) ? raw.at : Date.now();
  if (at < Date.UTC(2020, 0, 1) || at > Date.now() + 86_400_000) return null;
  const type = MEAL_TYPES.some((t) => t.id === raw.type) ? (raw.type as MealType) : 'snack';
  const meal: Meal = {
    id: typeof raw.id === 'string' && raw.id.length <= 80 ? raw.id : uid(),
    at,
    type,
    foods,
  };
  if (typeof raw.comment === 'string' && raw.comment.length <= 200) meal.comment = raw.comment;
  if (typeof raw.expression === 'string' && ['idle', 'happy', 'proud', 'thinking', 'comfort'].includes(raw.expression)) {
    meal.expression = raw.expression;
  }
  if (raw.photo === true) meal.photo = true;
  return meal;
}

/** Never throws. Accepts anything; returns a safe state plus notes about what was dropped. */
export function normalizeState(raw: unknown): { state: AppState; dropped: number } {
  if (!isRecord(raw)) return { state: freshState(), dropped: 0 };
  const target = Math.round(clampNumber(raw.target, MIN_TARGET, MAX_TARGET, DEFAULT_TARGET) / 50) * 50;
  const rawMeals = Array.isArray(raw.meals) ? raw.meals : [];
  const meals: Meal[] = [];
  let dropped = 0;
  for (const rawMeal of rawMeals.slice(0, 6000)) {
    const m = normalizeMeal(rawMeal);
    if (m) meals.push(m);
    else dropped += 1;
  }
  // A file with duplicated ids would make deletion ambiguous; keep the first.
  const seen = new Set<string>();
  const unique = meals.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
  unique.sort((a, b) => b.at - a.at);
  return {
    state: {
      version: 1,
      target,
      meals: unique,
      createdAt: numeric(raw.createdAt) ? raw.createdAt : Date.now(),
    },
    dropped: dropped + (rawMeals.length - meals.length),
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    return normalizeState(JSON.parse(raw)).state;
  } catch {
    return freshState();
  }
}

export function saveState(state: AppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'storage unavailable' };
  }
}

export function importState(text: string): { ok: true; state: AppState; dropped: number } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '这不是有效的 JSON 备份文件' };
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.meals)) return { ok: false, error: '备份文件里没有找到 meals 记录' };
  if (parsed.meals.length > 6000) return { ok: false, error: '备份记录超过 6000 条，无法导入' };
  const { state, dropped } = normalizeState(parsed);
  if (state.meals.length === 0 && parsed.meals.length > 0) return { ok: false, error: '备份里的食物都认不出来，未做任何改动' };
  return { ok: true, state, dropped };
}

export function exportPayload(state: AppState): string {
  return JSON.stringify({
    app: 'fantuan-calorie',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    target: state.target,
    createdAt: state.createdAt,
    meals: state.meals,
  }, null, 2);
}

export function dateKey(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts: number, delta: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + delta);
  return d.getTime();
}

export function formatTime(ts: number): string {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));
}

export function formatDayHeading(ts: number, today = Date.now()): string {
  const diff = Math.round((startOfDay(today) - startOfDay(ts)) / 86_400_000);
  const d = new Date(ts);
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (diff === 0) return `今天 · ${md}`;
  if (diff === 1) return `昨天 · ${md}`;
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${md} · ${weekdays[d.getDay()]}`;
}
