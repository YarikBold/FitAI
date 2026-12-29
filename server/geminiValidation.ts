import { mealTotals, scalePortion } from '../src/lib/mealTotals.js';
import { z } from 'zod';

const text = z.string().trim().min(1);
const grams = z.number().nonnegative();
const macros = z.object({ proteins_g: grams, fats_g: grams, carbs_g: grams, fiber_g: grams.default(0) });
const meal = z.object({
  title: text,
  calories: z.number().min(1),
  meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('snack'),
});
const recipe = meal.extend({
  macros,
  ingredients: z.array(text).min(1),
  instructions: z.array(text).min(1),
  prep_time_mins: grams,
  why_it_fits_goal: text,
  health_score: grams.max(10).optional(),
});
const portion = z
  .object({
    method: z.enum(['pieces', 'volume', 'visual', 'known']).optional(),
    quantity: grams.optional(),
    gramsPerUnit: grams.optional(),
    name: text,
    grams: grams.positive().max(5000),
    per100: macros.extend({ calories: grams.max(910) }).refine((m) => {
      const mass = m.proteins_g + m.carbs_g + m.fats_g;
      const energy = 4 * (m.proteins_g + m.carbs_g) + 9 * m.fats_g;
      // Allow rounding, fibre and label conventions.
      return (
        mass <= 103 &&
        m.fiber_g <= 100 &&
        Math.abs(energy - m.calories) <= Math.max(15, energy * 0.2, 4 * m.fiber_g)
      );
    }),
  })
  .transform(({ method, quantity, gramsPerUnit, ...item }) => {
    // A second cue may be missing, confused with a per-100 g value or use the wrong units.
    if (method === 'known') return { ...item, known: true };
    // Never extrapolate it across an order of magnitude or adjust a known weight.
    if ((method !== 'volume' && method !== 'pieces') || !quantity || !gramsPerUnit) return item;
    if (method === 'volume' && gramsPerUnit > 2) return item;
    const check = quantity * gramsPerUnit;
    const ratio = check / item.grams;
    if (ratio < 1 / 3 || ratio > 3 || check > 5000) return item;
    const weight = method === 'pieces' ? 0.7 : 0.5;
    return {
      ...item,
      grams: Math.max(0.1, Math.round((item.grams * (1 - weight) + check * weight) * 10) / 10),
    };
  });
// A coarse independent estimate for a single photographed plate. Discard unusable
// dimensions; bound the adjustment because depth is ambiguous from one view.
const geometry = z.object({
  shape: z.enum(['round', 'square']),
  widthCm: z.number().min(10).max(38),
  coveragePct: z.number().min(1).max(100),
  meanDepthCm: z.number().min(0.2).max(10),
  density: z.number().min(0.05).max(1.5),
});
export const analysis = meal
  .omit({ calories: true })
  .extend({
    comparisonGrams: grams.positive().max(5000).optional().catch(undefined),
    geometry: geometry.optional().catch(undefined),
    components: z.array(portion).min(1).max(30),
    confidence: grams.max(1),
    health_tip: z.string(),
  })
  .transform(({ geometry: g, comparisonGrams, components: items, ...value }) => {
    let components = items.map(({ name, grams, per100 }) => ({ name, grams, per100 }));
    if (g && !items.some((item) => 'known' in item)) {
      const area = g.widthCm ** 2 * (g.shape === 'round' ? Math.PI / 4 : 1);
      const volumeMass = ((area * g.coveragePct) / 100) * g.meanDepthCm * g.density;
      const total = components.reduce((sum, c) => sum + c.grams, 0);
      const ratio = volumeMass / total;
      if (ratio >= 0.2 && ratio <= 5) {
        // With a comparable plate, require agreement of two cues to change the
        // component estimate. One extreme depth or scale guess cannot dominate.
        const factor = comparisonGrams
          ? [1, ratio, comparisonGrams / total].sort((a, b) => a - b)[1]
          : Math.sqrt(ratio);
        const scale = Math.min(1.65, Math.max(0.55, factor));
        components = scalePortion(components, total * scale);
      }
    }
    return { ...value, components, ...mealTotals(components) };
  })
  .refine((value) => value.calories > 0);
export const entry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('food'), explanation: text, meal: meal.extend(macros.shape) }),
  z.object({
    type: z.literal('weight'),
    explanation: text,
    weight: z.object({ weight_kg: z.number().positive() }),
  }),
  z.object({
    type: z.literal('workout'),
    explanation: text,
    workout: z.object({ title: text, calories_burned: grams, duration_minutes: z.number().positive() }),
  }),
]);
export const responses = {
  '/api/gemini/generate-recipe': recipe,
  '/api/gemini/fridge-recipe': z.object({
    suggested_recipes: z.array(recipe).min(1),
    detected_ingredients: z.array(text),
    ai_fridge_comment: text,
  }),
  '/api/gemini/analyze-day': z.object({
    score: text,
    status_title: text,
    summary: text,
    pros: z.array(text),
    recommendations: z.array(text),
    macro_evaluation: text,
  }),
  '/api/gemini/weather-advice': z.object({
    recommendation_title: text,
    recommended_location: text,
    recommended_workout: text,
    ai_advice: text,
    clothing_tip: text,
  }),
};
export function geminiStatus(error: unknown) {
  const err = error as { status?: number; name?: string; message?: string };
  if (err?.status === 429) return 429;
  if (err?.status === 504 || /abort|timed? ?out|timeout/i.test(err?.name + ' ' + err?.message)) return 504;
  if (error instanceof z.ZodError || error instanceof SyntaxError) return 502;
  return 503;
}

const exercises = z.array(
  z.object({
    name: text,
    sets: z.number().int().positive(),
    reps: z.union([text, z.number().positive().transform(String)]),
    notes: z.string().optional(),
    weight_kg: grams.optional(),
  }),
);
const workout = z.object({
  day: text,
  workout_name: text,
  type: z.enum(['strength', 'cardio', 'flexibility', 'hiit', 'rest']),
  venue: z.enum(['gym', 'outdoor', 'home']).optional(),
  estimated_calories_burn: grams,
  duration_minutes: grams.optional(),
  exercises,
  notes: z.string().optional(),
});
export const adaptedWorkout = workout.extend({ exercises: exercises.min(1) });
export const weeklyPlan = z.object({
  nutrition: z.object({
    target_calories: z.number().positive(),
    macros,
    water_ml: z.number().positive(),
    daily_steps: grams,
  }),
  workout_plan: z.object({
    focus: text,
    weekly_frequency: z.number().int().min(1).max(7),
    schedule: z.array(workout.refine((day) => day.type === 'rest' || day.exercises.length > 0)).length(7),
  }),
});
