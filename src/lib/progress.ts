import type { MealLog, WeightLog } from '../types';
import { getLocalDateString } from './storage';

// FitAI prepends new measurements. Stable sorting keeps the latest entry for
// each date first, including older rows that only have a date in logged_at.
export function recentWeights(weights: WeightLog[]) {
  return [...weights].sort((a, b) => b.date.localeCompare(a.date));
}

export function progressDays(weights: WeightLog[], meals: Pick<MealLog, 'date' | 'calories'>[], today: Date) {
  const latest = new Map<string, number>();
  const calories = new Map<string, number>();
  for (const w of recentWeights(weights)) {
    if (!latest.has(w.date)) latest.set(w.date, w.weight_kg);
  }
  for (const meal of meals) {
    calories.set(meal.date, (calories.get(meal.date) ?? 0) + meal.calories);
  }
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
  const first = getLocalDateString(day);
  const prior = [...latest.keys()].find((key) => key < first);
  let weight = prior ? latest.get(prior) : undefined;
  return Array.from({ length: 30 }, () => {
    const key = getLocalDateString(day);
    weight = latest.get(key) ?? weight;
    const date = key.slice(8) + '.' + key.slice(5, 7);
    day.setDate(day.getDate() + 1);
    return { date, weight, calories: calories.get(key) };
  });
}
