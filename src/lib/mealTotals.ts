import type { FoodComponent } from '../types';

export function mealTotals(items: FoodComponent[]) {
  function sum(key: keyof FoodComponent['per100']) {
    return items.reduce((total, item) => total + (item.grams * item.per100[key]) / 100, 0);
  }
  const tenth = (n: number) => Math.round(n * 10) / 10;
  return {
    calories: Math.round(sum('calories')),
    macros: {
      proteins_g: tenth(sum('proteins_g')),
      fats_g: tenth(sum('fats_g')),
      carbs_g: tenth(sum('carbs_g')),
      fiber_g: tenth(sum('fiber_g')),
    },
  };
}

// Allocate tenths of a gram by cumulative share so rounding preserves the total.
export function scalePortion(items: FoodComponent[], grams: number) {
  const total = items.reduce((sum, c) => sum + c.grams, 0);
  if (!total || !Number.isFinite(grams) || grams <= 0 || grams > 5000) return items;
  let cumulative = 0,
    allocated = 0;
  return items.map((item) => {
    cumulative += item.grams;
    const next = Math.round((grams * 10 * cumulative) / total);
    const part = { ...item, grams: (next - allocated) / 10 };
    allocated = next;
    return part;
  });
}
