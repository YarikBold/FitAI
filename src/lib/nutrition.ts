const factors = {
  sedentary: 1.2,
  low: 1.2,
  light: 1.375,
  moderate: 1.55,
  medium: 1.55,
  high: 1.725,
  extreme: 1.9,
  very_high: 1.9,
};

export function macroTargets(target: number, weight: number, gender: 'male' | 'female') {
  const proteins_g = Math.round(Math.min(weight * (gender === 'female' ? 1.6 : 1.8), (target * 0.3) / 4));
  const fats_g = Math.round((target * 0.3) / 9);
  const carbs_g = Math.max(0, Math.round((target - proteins_g * 4 - fats_g * 9) / 4));
  return { proteins_g, fats_g, carbs_g, fiber_g: Math.min(40, Math.max(25, Math.round(target * 0.014))) };
}

export function calculateKbzhu(
  age: number,
  gender: 'male' | 'female',
  weight_kg: number,
  height_cm: number,
  activity_level:
    'sedentary' | 'light' | 'moderate' | 'high' | 'extreme' | 'low' | 'medium' | 'very_high' = 'moderate',
  goal: 'lose' | 'maintain' | 'gain' = 'lose',
  weekly_loss_rate_kg: number = 0.6,
) {
  // Mifflin–St Jeor, adult resting expenditure. Activity already includes routine exercise.
  const bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + (gender === 'male' ? 5 : -161);
  const maintenance = Math.round(bmr * (factors[activity_level] ?? 1.55));
  // Approximate starting adjustment, not a prediction of future weight.
  const requested = Math.round((Math.max(0, weekly_loss_rate_kg) * 7700) / 7);
  const floor = gender === 'male' ? 1500 : 1200;
  const deficit = Math.max(0, Math.min(requested, Math.floor(maintenance * 0.2), maintenance - floor));
  const adjustment = goal === 'lose' ? -deficit : goal === 'gain' ? Math.round(maintenance * 0.1) : 0;
  const target_calories = maintenance + adjustment;
  return {
    bmr: Math.round(bmr),
    maintenance,
    adjustment,
    limited: goal === 'lose' && deficit < requested,
    target_calories,
    macros: macroTargets(target_calories, weight_kg, gender),
    water_ml: Math.round(weight_kg * 35),
  };
}
