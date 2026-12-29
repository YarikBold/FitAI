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
