export type Category = '主食' | '家常菜' | '汤羹' | '快餐' | '饮品' | '水果' | '零食' | '甜点';

export interface Food {
  id: string;
  name: string;
  cat: Category;
  /** per 100 g (or 100 ml for drinks) */
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  /** grams in one familiar serving */
  serving: number;
  unit: string;
  emoji: string;
  tags: string[];
  aliases: string[];
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealFood {
  id: string;
  servings: number;
}

export interface Meal {
  id: string;
  at: number;
  type: MealType;
  foods: MealFood[];
  comment?: string;
  expression?: string;
  /** false when the cat guessed the photo; shown in the diary */
  photo?: boolean;
}

export interface Nutrition {
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
}

type Seed = [
  id: string, name: string, cat: Category, kcal: number, protein: number, carb: number, fat: number,
  serving: number, unit: string, emoji: string, tags: string, aliases?: string,
];

// Values are common-reference estimates per 100 g/ml, rounded for everyday logging.
const SEED: Seed[] = [
  ['rice', '白米饭', '主食', 116, 2.6, 25.9, 0.3, 150, '碗', '🍚', 'staple', '米饭 白饭 大米饭'],
  ['brown_rice', '糙米饭', '主食', 111, 2.6, 23, 0.9, 150, '碗', '🍚', 'staple', '杂粮饭 粗粮饭'],
  ['congee', '白粥', '主食', 46, 1.1, 9.8, 0.3, 300, '碗', '🥣', 'staple light', '稀饭 大米粥 白稀饭'],
  ['millet_congee', '小米粥', '主食', 46, 1.4, 8.4, 0.7, 300, '碗', '🥣', 'staple light', '小米稀饭'],
  ['mantou', '馒头', '主食', 223, 7, 47, 1.1, 100, '个', '🍞', 'staple', '白馒头 刀切馒头'],
  ['huajuan', '花卷', '主食', 214, 6.4, 45, 1, 100, '个', '🍞', 'staple', '葱油花卷'],
  ['baozi', '猪肉包子', '主食', 227, 8, 28, 9, 100, '份', '🥟', 'staple protein', '肉包 包子 大肉包'],
  ['xiaolongbao', '小笼包', '主食', 230, 9, 24, 10, 100, '笼', '🥟', 'staple protein', '小笼汤包 汤包'],
  ['dumplings', '猪肉白菜饺子', '主食', 218, 9.5, 24, 9, 200, '份', '🥟', 'staple protein', '水饺 饺子 猪肉饺子'],
  ['noodles', '清汤面', '主食', 110, 3.5, 23, 0.6, 250, '碗', '🍜', 'staple', '煮面条 汤面 阳春面 挂面'],
  ['beef_noodles', '红烧牛肉面', '主食', 127, 6.5, 15, 4.5, 450, '碗', '🍜', 'staple protein', '牛肉面 牛肉拉面 红烧面'],
  ['egg_fried_rice', '蛋炒饭', '主食', 180, 5.2, 24, 6.8, 250, '盘', '🍚', 'staple protein fatty', '炒饭 鸡蛋炒饭'],
  ['youtiao', '油条', '主食', 388, 6.9, 51, 17.6, 60, '根', '🥖', 'staple fatty', '大油条 炸油条'],
  ['whole_wheat', '全麦面包', '主食', 246, 8.5, 42, 3.4, 60, '份', '🍞', 'staple', '全麦吐司 吐司 面包'],
  ['oats', '燕麦片', '主食', 377, 15, 61, 6.7, 40, '碗', '🥣', 'staple light', '燕麦 麦片 即食燕麦'],
  ['sweet_potato', '蒸红薯', '主食', 86, 1.6, 20.1, 0.1, 150, '个', '🍠', 'staple light', '红薯 地瓜 烤红薯 番薯'],
  ['corn', '煮玉米', '主食', 112, 4, 22.8, 1.2, 200, '根', '🌽', 'staple light', '玉米 甜玉米 糯玉米'],
  ['jianbing', '煎饼果子', '主食', 260, 8, 33, 10, 220, '套', '🫓', 'staple protein fatty', '煎饼 杂粮煎饼'],
  ['instant_noodles', '方便面', '主食', 472, 9, 61, 21, 100, '包', '🍜', 'staple fatty', '泡面 速食面'],
  ['tomato_egg', '番茄炒蛋', '家常菜', 87, 4.5, 4.5, 5.6, 200, '盘', '🍅', 'protein veg', '西红柿炒蛋 西红柿炒鸡蛋 番茄炒鸡蛋'],
  ['kung_pao', '宫保鸡丁', '家常菜', 163, 12, 8, 9, 200, '盘', '🍗', 'protein nuts', '宫爆鸡丁 花生鸡丁'],
  ['braised_pork', '红烧肉', '家常菜', 369, 13, 5, 33, 120, '份', '🥩', 'protein fatty', '东坡肉 五花肉 红烧五花肉'],
  ['pepper_pork', '青椒肉丝', '家常菜', 121, 9, 4, 7.5, 180, '盘', '🌶️', 'protein veg', '尖椒肉丝 青椒炒肉'],
  ['yuxiang_pork', '鱼香肉丝', '家常菜', 155, 9, 10, 9, 180, '盘', '🥢', 'protein', '鱼香猪肉'],
  ['mapo_tofu', '麻婆豆腐', '家常菜', 126, 7.5, 5.5, 8.4, 200, '盘', '🌶️', 'protein spicy', '麻辣豆腐'],
  ['broccoli', '清炒西兰花', '家常菜', 49, 3.3, 4.3, 2.5, 200, '盘', '🥦', 'veg light', '西兰花 炒西兰花'],
  ['greens', '蒜蓉青菜', '家常菜', 55, 2.2, 4, 3.4, 200, '盘', '🥬', 'veg light', '炒青菜 清炒时蔬 油麦菜 生菜 小白菜'],
  ['potato_shreds', '酸辣土豆丝', '家常菜', 96, 2, 15, 3.2, 180, '盘', '🥔', 'veg', '土豆丝 炒土豆丝'],
  ['di_san_xian', '地三鲜', '家常菜', 138, 2.2, 13, 8.8, 200, '盘', '🍆', 'veg fatty', '茄子土豆青椒'],
  ['green_beans', '干煸四季豆', '家常菜', 105, 2.5, 8, 7, 180, '盘', '🫛', 'veg', '四季豆 豆角'],
  ['cola_wings', '可乐鸡翅', '家常菜', 190, 14, 9, 11, 150, '盘', '🍗', 'protein sweet', '鸡翅 可乐鸡翅'],
  ['chicken_breast', '烤鸡胸肉', '家常菜', 165, 31, 0, 3.6, 120, '份', '🍗', 'protein light', '鸡胸 鸡胸肉 煎鸡胸'],
  ['steamed_fish', '清蒸鲈鱼', '家常菜', 105, 18.6, 0.8, 3, 150, '条', '🐟', 'protein light', '清蒸鱼 鲈鱼 蒸鱼'],
  ['boiled_fish', '水煮鱼', '家常菜', 124, 13, 3, 6.8, 250, '份', '🐟', 'protein spicy fatty', '水煮鱼片'],
  ['pickled_fish', '酸菜鱼', '家常菜', 98, 11, 2, 5, 300, '份', '🐟', 'protein', '酸菜鱼片'],
  ['beef_stirfry', '小炒黄牛肉', '家常菜', 139, 15, 4.5, 6.5, 180, '盘', '🥩', 'protein spicy', '小炒牛肉 炒牛肉'],
  ['sweet_sour_pork', '糖醋里脊', '家常菜', 234, 13, 20, 12, 180, '盘', '🍖', 'protein sweet fatty', '糖醋肉 锅包肉'],
  ['cucumber', '拍黄瓜', '家常菜', 45, 1, 3, 3, 150, '盘', '🥒', 'veg light', '凉拌黄瓜 黄瓜'],
  ['wood_ear', '凉拌木耳', '家常菜', 48, 1.5, 6, 2, 150, '盘', '🥗', 'veg light', '木耳 凉拌黑木耳'],
  ['salad', '蔬菜沙拉', '家常菜', 58, 1.5, 4.5, 3.8, 200, '碗', '🥗', 'veg light', '沙拉 色拉 轻食沙拉'],
  ['steamed_egg', '鸡蛋羹', '家常菜', 65, 5.6, 2.8, 3.5, 150, '碗', '🥚', 'protein light', '蒸蛋 水蒸蛋 蒸鸡蛋'],
  ['fried_egg', '煎蛋', '家常菜', 196, 13.6, 0.8, 15, 50, '个', '🍳', 'protein', '煎鸡蛋 荷包蛋'],
  ['boiled_egg', '水煮蛋', '家常菜', 144, 13.3, 2.8, 8.8, 50, '个', '🥚', 'protein', '煮鸡蛋 白煮蛋 鸡蛋'],
  ['egg_soup', '紫菜蛋花汤', '汤羹', 32, 2.4, 2.5, 1.6, 250, '碗', '🍲', 'light', '蛋花汤 紫菜汤'],
  ['tomato_beef', '番茄牛腩', '汤羹', 118, 10, 5, 6.5, 250, '碗', '🍲', 'protein', '西红柿牛腩 牛腩'],
  ['curry_rice', '咖喱鸡饭', '主食', 150, 6, 20, 5, 400, '份', '🍛', 'staple protein', '咖喱饭 咖喱鸡肉饭'],
  ['luroufan', '卤肉饭', '主食', 188, 7, 22, 8, 350, '碗', '🍛', 'staple protein fatty', '鲁肉饭 肉燥饭'],
  ['sushi', '寿司拼盘', '主食', 150, 5, 26, 3, 250, '份', '🍣', 'staple protein', '寿司 三文鱼寿司 紫菜包饭'],
  ['burger', '汉堡', '快餐', 250, 12, 28, 10, 150, '个', '🍔', 'fast protein fatty', '牛肉汉堡 鸡腿堡 汉堡包'],
  ['fries', '薯条', '快餐', 312, 3.4, 41, 15, 100, '份', '🍟', 'fast fatty', '炸薯条'],
  ['fried_chicken', '炸鸡', '快餐', 280, 20, 12, 17, 150, '份', '🍗', 'fast protein fatty', '炸鸡块 炸鸡腿 鸡米花'],
  ['pizza', '披萨', '快餐', 266, 11, 33, 10, 100, '片', '🍕', 'fast protein fatty', '比萨 匹萨'],
  ['sandwich', '三明治', '快餐', 240, 10, 27, 10, 150, '个', '🥪', 'staple protein', '三文治 火腿三明治'],
  ['hotpot', '火锅', '快餐', 160, 9, 7, 11, 300, '份', '🍲', 'meal protein spicy fatty', '麻辣火锅 涮火锅'],
  ['malatang', '麻辣烫', '快餐', 110, 6, 10, 5, 400, '碗', '🍲', 'meal protein spicy', '冒菜 麻辣烫'],
  ['bbq', '烧烤串', '快餐', 220, 16, 5, 15, 150, '份', '🍢', 'meal protein spicy', '烤串 烧烤 羊肉串'],
  ['latte', '拿铁', '饮品', 60, 3.2, 4.8, 3.2, 350, '杯', '☕', 'drink', '咖啡 拿铁咖啡 牛奶咖啡 卡布奇诺'],
  ['americano', '美式咖啡', '饮品', 2, 0.1, 0.3, 0, 350, '杯', '☕', 'drink light', '黑咖啡 美式 冰美式'],
  ['bubble_tea', '珍珠奶茶', '饮品', 92, 1.2, 17, 2.2, 500, '杯', '🧋', 'drink sweet', '奶茶 波霸奶茶 珍珠奶盖'],
  ['unsweet_tea', '无糖茶', '饮品', 0, 0, 0, 0, 500, '瓶', '🍵', 'drink light', '绿茶 乌龙茶 东方树叶 纯茶'],
  ['cola', '可乐', '饮品', 43, 0, 10.6, 0, 330, '罐', '🥤', 'drink sweet', '汽水 碳酸饮料 雪碧'],
  ['soy_milk', '无糖豆浆', '饮品', 31, 3, 1.2, 1.6, 300, '杯', '🥛', 'drink protein light', '豆浆 现磨豆浆'],
  ['milk', '全脂牛奶', '饮品', 65, 3.3, 4.8, 3.6, 250, '盒', '🥛', 'drink protein', '牛奶 纯牛奶 鲜奶'],
  ['yogurt', '原味酸奶', '饮品', 72, 2.8, 9.3, 2.7, 150, '杯', '🥛', 'drink protein', '酸奶 老酸奶 无糖酸奶'],
  ['apple', '苹果', '水果', 53, 0.4, 13.7, 0.2, 200, '个', '🍎', 'fruit light', '红富士 青苹果'],
  ['banana', '香蕉', '水果', 93, 1.4, 22, 0.2, 120, '根', '🍌', 'fruit', '芭蕉'],
  ['orange', '橙子', '水果', 48, 0.8, 11.1, 0.2, 200, '个', '🍊', 'fruit light', '甜橙 脐橙 橘子 砂糖橘'],
  ['cherry_tomato', '圣女果', '水果', 25, 0.9, 5.8, 0.2, 150, '份', '🍅', 'fruit veg light', '小番茄 樱桃番茄 西红柿'],
  ['mixed_nuts', '混合坚果', '零食', 607, 18, 21, 53, 30, '包', '🥜', 'snack protein fatty', '每日坚果 核桃 杏仁 腰果'],
  ['dark_chocolate', '黑巧克力', '零食', 546, 4.9, 61, 31, 20, '块', '🍫', 'snack sweet', '巧克力'],
  ['cream_cake', '奶油蛋糕', '甜点', 348, 5, 42, 18, 100, '块', '🍰', 'sweet fatty', '蛋糕 生日蛋糕 芝士蛋糕 慕斯'],
  ['ice_cream', '冰淇淋', '甜点', 207, 3.5, 24, 11, 80, '个', '🍨', 'sweet fatty', '雪糕 冰激凌 甜筒'],
  ['cookies', '饼干', '零食', 433, 6, 71, 14, 30, '份', '🍪', 'snack sweet', '曲奇 苏打饼干 小饼干'],
  ['mooncake', '月饼', '甜点', 411, 5.5, 58, 18, 80, '个', '🥮', 'sweet fatty', '莲蓉月饼 豆沙月饼'],
];

export const FOODS: Food[] = SEED.map(([id, name, cat, kcal, protein, carb, fat, serving, unit, emoji, tags, aliases]) => ({
  id, name, cat, kcal, protein, carb, fat, serving, unit, emoji,
  tags: tags.split(' '),
  aliases: aliases ? aliases.split(' ') : [],
}));

export const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]));

export const CATEGORIES: Array<'全部' | Category> = ['全部', '主食', '家常菜', '汤羹', '快餐', '饮品', '水果', '零食', '甜点'];

export const MEAL_TYPES: Array<{ id: MealType; label: string; short: string }> = [
  { id: 'breakfast', label: '早餐', short: '早' },
  { id: 'lunch', label: '午餐', short: '午' },
  { id: 'dinner', label: '晚餐', short: '晚' },
  { id: 'snack', label: '加餐', short: '加' },
];

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐',
};

export function autoMealType(ts = Date.now()): MealType {
  const h = new Date(ts).getHours();
  if (h >= 4 && h < 10) return 'breakfast';
  if (h >= 10 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

export function nutritionFor(food: Food, servings: number): Nutrition {
  const g = food.serving * servings;
  return {
    kcal: (food.kcal * g) / 100,
    protein: (food.protein * g) / 100,
    carb: (food.carb * g) / 100,
    fat: (food.fat * g) / 100,
  };
}

export function mealNutrition(meal: Pick<Meal, 'foods'>): Nutrition {
  const total: Nutrition = { kcal: 0, protein: 0, carb: 0, fat: 0 };
  for (const item of meal.foods) {
    const food = FOOD_BY_ID.get(item.id);
    if (!food) continue;
    const n = nutritionFor(food, item.servings);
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

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function calibratePortionLabel(servings: number): string {
  if (servings === 0.5) return '半份';
  if (servings === 1) return '一份';
  if (servings === 1.5) return '一份半';
  if (servings === 2) return '两份';
  return `${servings} 份`;
}

/** Warm, non-shaming cat commentary. Deliberately rule-based so the app works offline. */
export function catComment(foods: MealFood[], totalKcal: number, remainingAfter: number, target: number): { comment: string; expression: string } {
  const tags = new Set<string>();
  const names: string[] = [];
  for (const f of foods) {
    const food = FOOD_BY_ID.get(f.id);
    if (!food) continue;
    names.push(food.name);
    food.tags.forEach((t) => tags.add(t));
  }
  const first = foods[0]?.id;

  if (remainingAfter < 0) {
    if (first === 'bubble_tea' || (tags.has('sweet') && tags.has('drink'))) {
      return { comment: '奶茶的快乐本喵记下了，超出的部分也算得明明白白。下一顿清淡点，喵不怪你。', expression: 'comfort' };
    }
    return { comment: `今天已经吃够啦，超出 ${Math.abs(remainingAfter)} 大卡。别自责，下一顿清淡点，本喵陪你慢慢调。`, expression: 'comfort' };
  }
  if (totalKcal >= 900) {
    return { comment: '这顿吃得真扎实，本喵的小算盘都震了一下。下顿多来点菜，少点油就好。', expression: 'thinking' };
  }
  if (tags.has('fast') && tags.has('fatty')) {
    return { comment: '香的都在这里了。偶尔放纵不扣小鱼干，下一顿记得多夹两筷子青菜。', expression: 'happy' };
  }
  if (tags.has('sweet') && totalKcal >= 300) {
    return { comment: '甜的记好了，快乐是真的，热量也是真的。留一点给明天，喵。', expression: 'thinking' };
  }
  if (tags.has('veg') && tags.has('protein')) {
    return { comment: '有菜有肉，搭配得不错。本喵批准你慢慢吃，别烫着。', expression: 'proud' };
  }
  if (totalKcal <= 220) {
    return { comment: '这一顿轻轻的，本喵记好了。晚点饿了别硬扛，加餐也可以来问我。', expression: 'happy' };
  }
  if (tags.has('spicy')) {
    return { comment: '辣的香得本喵胡须都翘了。多喝点水，别光顾着过瘾。', expression: 'happy' };
  }
  if (totalKcal <= target * 0.3) {
    return { comment: '分量刚刚好，账本又清楚了一点。不是让你少吃，是让你心里有数。', expression: 'proud' };
  }
  return { comment: '记好啦。这一顿的快乐和热量，本喵都替你收好了。', expression: 'happy' };
}

export function greeting(now = Date.now()): string {
  const h = new Date(now).getHours();
  if (h < 5) return '夜深了';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}
