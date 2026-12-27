import { z } from 'zod';
import { DAYS_OF_WEEK } from '../src/lib/workoutSchedule';

const number = z.number().nonnegative();
const text = z.string().trim().min(1);
const strings = z.array(text);
const mealType = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);
const nutrients = { proteins_g: number, fats_g: number, carbs_g: number, fiber_g: number.default(0) };
const macros = z.object(nutrients);
const meal = { title: text, calories: number, meal_type: mealType };
const score = z.number().min(1).max(10);
const recipe = z.object({
  ...meal,
  macros,
  prep_time_mins: number,
  ingredients: strings.min(1),
  instructions: strings.min(1),
  why_it_fits_goal: text,
  health_score: score,
});
const nutrition = {
  target_calories: number.positive(),
  macros,
  water_ml: number.positive(),
  daily_steps: number.positive(),
};
const plan = z.looseObject({
  weekly_frequency: number.max(7),
  focus: z.string(),
  schedule: z.array(
    z.looseObject({
      day: text,
      workout_name: text,
      estimated_calories_burn: number,
      type: text,
      exercises: z.array(
        z.looseObject({ name: text, sets: number, reps: z.union([text, number]).transform(String) }),
      ),
    }),
  ),
});
export const outputs: Record<string, z.ZodType> = {
  'generate-recipe': recipe,
  'fridge-recipe': z.object({
    detected_ingredients: strings,
    suggested_recipes: z.array(recipe).min(1),
    ai_fridge_comment: text,
  }),
  'analyze-food': z.object({
    ...meal,
    macros,
    confidence: number.max(1),
    health_score: score,
    health_tip: text,
  }),
  'parse-text-voice': z.discriminatedUnion('type', [
    z.object({
      type: z.literal('food'),
      meal: z.object({ ...meal, ...nutrients }),
      explanation: z.string().optional(),
    }),
    z.object({
      type: z.literal('workout'),
      workout: z.object({ title: text, duration_minutes: number, calories_burned: number }),
      explanation: z.string().optional(),
    }),
    z.object({
      type: z.literal('weight'),
      weight: z.object({ weight_kg: number.positive() }),
      explanation: z.string().optional(),
    }),
  ]),
  'generate-workout': z.object({
    nutrition: z.object(nutrition),
    workout_plan: plan.refine(({ schedule }) => {
      const days = schedule.map((d) => d.day.toLowerCase());
      return (
        days.length > 0 &&
        new Set(days).size === days.length &&
        days.every((day) => DAYS_OF_WEEK.some((d) => d.toLowerCase() === day))
      );
    }),
  }),
  'weather-advice': z.object({
    recommendation_title: text,
    recommended_location: text,
    recommended_workout: text,
    ai_advice: text,
    clothing_tip: text,
  }),
  'analyze-day': z.object({
    score: text,
    status_title: text,
    summary: text,
    pros: strings,
    recommendations: strings,
    macro_evaluation: text,
  }),
};

const log = { id: text, date: z.iso.date(), logged_at: z.string() };
const counts = z.record(z.iso.date(), number);
export const diary = z.object({
  profile: z.looseObject({
    user_id: text,
    name: z.string(),
    weight_kg: number.positive(),
    ...nutrition,
    workout_plan: plan,
  }),
  meals: z.array(z.looseObject({ ...log, ...meal, ...nutrients })),
  workouts: z.array(
    z.looseObject({ ...log, title: text, duration_minutes: number, calories_burned: number }),
  ),
  weights: z.array(z.looseObject({ ...log, weight_kg: number.positive() })),
  favorites: z.array(z.looseObject({ id: text, ...meal, ...nutrients })),
  notes: z.array(z.looseObject({ id: text, title: z.string(), content: z.string() })),
  water: counts,
  steps: counts,
});
