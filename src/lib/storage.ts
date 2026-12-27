import { UserProfile, FavoriteMeal, WorkoutPlan } from '../types';

export const DEFAULT_WORKOUT_PLAN: WorkoutPlan = {
  weekly_frequency: 3,
  focus: "Снижение веса и рельеф",
  schedule: [
    {
      day: "Понедельник",
      workout_name: "Силовая фуллбоди",
      type: "strength",
      estimated_calories_burn: 350,
      exercises: [
        { name: "Приседания со штангой / гантелями", sets: 3, reps: "12-15" },
        { name: "Жим гантелей лежа", sets: 3, reps: "10-12" },
        { name: "Тяга верхнего блока / Подтягивания", sets: 3, reps: "10-12" },
        { name: "Планка", sets: 3, reps: "45 сек" }
      ]
    },
    {
      day: "Среда",
      workout_name: "Интервальное кардио (HIIT)",
      type: "hiit",
      estimated_calories_burn: 300,
      exercises: [
        { name: "Бёрпи (Burpees)", sets: 4, reps: "45 сек" },
        { name: "Скалолаз (Mountain Climbers)", sets: 4, reps: "45 сек" },
        { name: "Прыжки Запрыгивания / Jumping Jacks", sets: 4, reps: "60 сек" },
        { name: "Заминка и стретчинг", sets: 1, reps: "10 мин" }
      ]
    },
    {
      day: "Пятница",
      workout_name: "Фитнес & КОР",
      type: "strength",
      estimated_calories_burn: 320,
      exercises: [
        { name: "Выпады назад", sets: 3, reps: "12 на ногу" },
        { name: "Отжимания от пола", sets: 3, reps: "12-15" },
        { name: "Румынская тяга", sets: 3, reps: "12-15" },
        { name: "Скручивания на пресс", sets: 3, reps: "20" }
      ]
    }
  ]
};

export const DEFAULT_PROFILE: UserProfile = {
  id: 'profile_1',
  user_id: 'default_user',
  name: 'Александр',
  age: 26,
  gender: 'male',
  weight_kg: 78.5,
  target_weight_kg: 72.0,
  height_cm: 180,
  activity_level: 'moderate',
  goal: 'lose',
  weekly_loss_rate_kg: 0.6,
  city: 'Москва',
  workout_venue: 'gym',
  target_calories: 2400,
  macros: {
    proteins_g: 160,
    fats_g: 80,
    carbs_g: 260,
    fiber_g: 30
  },
  water_ml: 2500,
  daily_steps: 8000,
  workout_plan: DEFAULT_WORKOUT_PLAN
};

export const DEFAULT_FAVORITES: FavoriteMeal[] = [
  {
    id: 'fav_1',
    title: 'Овсяная каша с бананом и ягодами',
    calories: 340,
    proteins_g: 12,
    fats_g: 6,
    carbs_g: 58,
    fiber_g: 7,
    meal_type: 'breakfast',
    icon: '🥣'
  },
  {
    id: 'fav_2',
    title: 'Куриное филе с гречкой и салатом',
    calories: 480,
    proteins_g: 45,
    fats_g: 10,
    carbs_g: 52,
    fiber_g: 6,
    meal_type: 'lunch',
    icon: '🍗'
  },
  {
    id: 'fav_3',
    title: 'Творог 5% с греческим йогуртом',
    calories: 260,
    proteins_g: 32,
    fats_g: 8,
    carbs_g: 14,
    fiber_g: 1,
    meal_type: 'snack',
    icon: '🧀'
  },
  {
    id: 'fav_4',
    title: 'Лосось на пару с запеченными овощами',
    calories: 520,
    proteins_g: 38,
    fats_g: 24,
    carbs_g: 22,
    fiber_g: 8,
    meal_type: 'dinner',
    icon: '🐟'
  }
];

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper to get today string formatted YYYY-MM-DD
export function getTodayString(): string {
  return getLocalDateString(new Date());
}

// Pre-configured accounts as requested
export const PRECONFIGURED_ACCOUNTS = [
  {
    login: 'yaroslav@calzen.app',
    name: 'Ярослав',
    defaultProfile: {
      id: 'prof_yaroslav',
      user_id: 'yaroslav@calzen.app',
      name: 'Ярослав',
      gender: 'male' as const,
      age: 26,
      weight_kg: 78,
      height_cm: 182,
      activity_level: 'moderate' as const,
      goal: 'maintain' as const,
      target_calories: 2500,
      macros: { proteins_g: 150, fats_g: 75, carbs_g: 280, fiber_g: 30 },
      water_ml: 2700,
      daily_steps: 10000,
      workout_plan: DEFAULT_WORKOUT_PLAN
    }
  },
  {
    login: 'olesya@calzen.app',
    name: 'Олеся',
    defaultProfile: {
      id: 'prof_olesya',
      user_id: 'olesya@calzen.app',
      name: 'Олеся',
      gender: 'female' as const,
      age: 24,
      weight_kg: 56,
      height_cm: 168,
      activity_level: 'light' as const,
      goal: 'maintain' as const,
      target_calories: 1850,
      macros: { proteins_g: 110, fats_g: 55, carbs_g: 225, fiber_g: 25 },
      water_ml: 2000,
      daily_steps: 8000,
      workout_plan: DEFAULT_WORKOUT_PLAN
    }
  }
];

export function calculateKbzhu(
  age: number,
  gender: 'male' | 'female',
  weight_kg: number,
  height_cm: number,
  activity_level: 'sedentary' | 'light' | 'moderate' | 'high' | 'extreme',
  goal: 'lose' | 'maintain' | 'gain',
  weekly_loss_rate_kg: number = 0.6
) {
  const safeAge = Number(age) || 25;
  const safeWeight = Number(weight_kg) || 70;
  const safeHeight = Number(height_cm) || 175;
  const safeRate = Number(weekly_loss_rate_kg) || 0.6;
  const safeGoal = goal || 'lose';
  const safeGender = gender || 'male';
  const safeActivity = activity_level || 'moderate';

  let bmr = 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge;
  if (safeGender === 'male') {
    bmr += 5;
  } else {
    bmr -= 161;
  }

  const activityMultipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    high: 1.725,
    extreme: 1.9
  };
  const act = activityMultipliers[safeActivity] || 1.375;
  const tdee = bmr * act;

  let calories = tdee;
  if (safeGoal === 'lose') {
    // 1 kg fat ~= 7700 kcal -> weekly_loss_rate_kg * 7700 / 7 per day deficit
    const dailyDeficit = (safeRate * 7700) / 7;
    calories = Math.max(1200, Math.max(bmr * 0.9, tdee - dailyDeficit));
  } else if (safeGoal === 'gain') {
    calories = tdee + 350;
  }

  const target_calories = Math.round(calories) || 2000;

  let proteinPerKg = 1.8;
  if (safeGoal === 'lose') proteinPerKg = 2.0;
  if (safeGoal === 'gain') proteinPerKg = 2.1;

  const proteins_g = Math.round(safeWeight * proteinPerKg) || 140;
  const fats_g = Math.round((target_calories * 0.28) / 9) || 60;
  const carbs_g = Math.max(50, Math.round((target_calories - (proteins_g * 4 + fats_g * 9)) / 4)) || 200;
  const fiber_g = Math.min(40, Math.max(25, Math.round(safeWeight * 0.35))) || 25;
  const water_ml = Math.round(safeWeight * 35) || 2500;

  return {
    target_calories,
    macros: {
      proteins_g,
      fats_g,
      carbs_g,
      fiber_g
    },
    water_ml
  };
}

// Calculate dynamic daily calorie and macro target per day of week (Zig-zag cycling)
export function getDailyTargetForDate(
  dateStr: string,
  baseTargetCalories: number,
  baseMacros: { proteins_g: number; fats_g: number; carbs_g: number; fiber_g: number }
) {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    return {
      dayName: '',
      targetCalories: baseTargetCalories,
      macros: baseMacros,
      offset: 0
    };
  }

  const dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  // Offsets for [Sun, Mon, Tue, Wed, Thu, Fri, Sat] summing to 0
  const dayOffsets = [-50, -100, -50, +30, -70, +60, +180];
  const offset = dayOffsets[dayOfWeek] || 0;

  const dayTargetCalories = Math.max(1200, baseTargetCalories + offset);
  const extraCarbs = Math.round((dayTargetCalories-baseTargetCalories) / 4);

  const dayMacros = {
    proteins_g: baseMacros.proteins_g,
    fats_g: baseMacros.fats_g,
    carbs_g: Math.max(30, baseMacros.carbs_g + extraCarbs),
    fiber_g: baseMacros.fiber_g
  };

  const dayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

  return {
    dayName: dayNames[dayOfWeek],
    targetCalories: dayTargetCalories,
    macros: dayMacros,
    offset:dayTargetCalories-baseTargetCalories
  };
}
