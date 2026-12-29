import type { GeminiFoodAnalysis } from '../types';

// Use the current ingredient amounts, including any edits in the scanner.
// An independently edited total no longer supports an ingredient percentage.
export function mainContribution({ components, calories }: GeminiFoodAnalysis) {
  if (!components || components.length < 2) return;
  const energy = components.map((c) => (c.grams * c.per100.calories) / 100);
  const sum = energy.reduce((a, b) => a + b, 0);
  if (!sum || Math.round(sum) !== calories) return;
  const top = Math.max(...energy);
  const percent = Math.round((top / sum) * 100);
  if (percent < 30 || percent >= 100 || energy.filter((v) => v === top).length !== 1) return;
  return { name: components[energy.indexOf(top)].name, percent };
}
