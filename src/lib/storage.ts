import { UserProfile, MealLog, WorkoutLog, WeightLog, FavoriteMeal, WorkoutPlan, NoteItem } from '../types';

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
    password: 'CalZenTest2026!',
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
    password: 'CalZenTest_2026!',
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

// Active user session management
export function loadActiveUserEmail(): string | null {
  return sessionStorage.getItem('calzen_active_user_email') || localStorage.getItem('calzen_active_user_email');
}

export function saveActiveUserEmail(email: string, rememberMe: boolean = true) {
  sessionStorage.setItem('calzen_active_user_email', email);
  if (rememberMe) {
    localStorage.setItem('calzen_active_user_email', email);
  } else {
    localStorage.removeItem('calzen_active_user_email');
  }
}

export function clearActiveUserEmail() {
  sessionStorage.removeItem('calzen_active_user_email');
  localStorage.removeItem('calzen_active_user_email');
}

export function authenticateUser(
  loginInput: string,
  passwordInput: string,
  rememberMe: boolean = true
): { success: boolean; email?: string; name?: string; error?: string } {
  const cleanLogin = loginInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();
  
  // Check preconfigured accounts
  const found = PRECONFIGURED_ACCOUNTS.find(
    (acc) => acc.login.toLowerCase() === cleanLogin
  );

  if (found) {
    if (found.password.trim() === cleanPass) {
      saveActiveUserEmail(found.login, rememberMe);
      return { success: true, email: found.login, name: found.name };
    } else {
      return { success: false, error: 'Неверный пароль' };
    }
  }

  // Support any custom account
  if (cleanLogin.length >= 3 && cleanPass.length >= 4) {
    const userName = cleanLogin.split('@')[0];
    const capitalizedName = userName.charAt(0).toUpperCase() + userName.slice(1);
    saveActiveUserEmail(cleanLogin, rememberMe);
    return { success: true, email: cleanLogin, name: capitalizedName };
  }

  return { success: false, error: 'Неверный логин или пароль (мин. 3 символа логин, 4 символа пароль)' };
}

// User-isolated key generator
function getUserKeyPrefix(userEmail?: string): string {
  const activeEmail = userEmail || loadActiveUserEmail() || 'default';
  const sanitized = activeEmail.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return `calzen_u_${sanitized}_`;
}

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
  const extraCarbs = Math.round(offset / 4);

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
    offset
  };
}

// Local Storage Wrappers
export function loadProfile(userEmail?: string): UserProfile {
  const prefix = getUserKeyPrefix(userEmail);
  const activeEmail = userEmail || loadActiveUserEmail() || '';
  const saved = localStorage.getItem(prefix + 'profile');
  
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // fallback
    }
  }

  // Check if activeEmail corresponds to a preconfigured account
  const pre = PRECONFIGURED_ACCOUNTS.find(a => a.login.toLowerCase() === activeEmail.toLowerCase());
  if (pre) {
    const p = pre.defaultProfile;
    localStorage.setItem(prefix + 'profile', JSON.stringify(p));
    return p;
  }

  // Generic profile for custom user
  const customProfile: UserProfile = {
    ...DEFAULT_PROFILE,
    id: 'prof_' + Date.now(),
    user_id: activeEmail || 'user',
    name: activeEmail ? activeEmail.split('@')[0] : 'Пользователь'
  };
  localStorage.setItem(prefix + 'profile', JSON.stringify(customProfile));
  return customProfile;
}

export function saveProfile(profile: UserProfile, userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'profile', JSON.stringify(profile));
  pushLocalDataToCloud(userEmail);
}

export function loadMealLogs(userEmail?: string): MealLog[] {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(prefix + 'meals');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }
  return [];
}

export function saveMealLogs(meals: MealLog[], userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'meals', JSON.stringify(meals));
  pushLocalDataToCloud(userEmail);
}

export function loadWorkoutLogs(userEmail?: string): WorkoutLog[] {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(prefix + 'workouts');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }
  return [];
}

export function saveWorkoutLogs(workouts: WorkoutLog[], userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'workouts', JSON.stringify(workouts));
  pushLocalDataToCloud(userEmail);
}

export function loadWeightLogs(userEmail?: string): WeightLog[] {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(prefix + 'weights');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }
  return [];
}

export function saveWeightLogs(weights: WeightLog[], userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'weights', JSON.stringify(weights));
  pushLocalDataToCloud(userEmail);
}

export function loadWaterIntake(date: string, userEmail?: string): number {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(`${prefix}water_${date}`);
  return saved ? parseInt(saved, 10) || 0 : 0;
}

export function saveWaterIntake(date: string, amountMl: number, userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(`${prefix}water_${date}`, amountMl.toString());
  pushLocalDataToCloud(userEmail);
}

export function loadSteps(date: string, userEmail?: string): number {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(`${prefix}steps_${date}`);
  return saved ? parseInt(saved, 10) || 0 : 0;
}

export function saveSteps(date: string, steps: number, userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(`${prefix}steps_${date}`, steps.toString());
  pushLocalDataToCloud(userEmail);
}

export function loadFavorites(userEmail?: string): FavoriteMeal[] {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(prefix + 'favorites');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return DEFAULT_FAVORITES;
    }
  }
  return DEFAULT_FAVORITES;
}

export function saveFavorites(favs: FavoriteMeal[], userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'favorites', JSON.stringify(favs));
  pushLocalDataToCloud(userEmail);
}

export const DEFAULT_NOTES: NoteItem[] = [
  {
    id: 'note_1',
    title: 'Рекомендация ИИ по гидратации',
    content: 'Пейте не менее 500 мл чистой воды сразу после пробуждения для ускорения метаболизма.',
    created_at: new Date().toLocaleDateString('ru-RU'),
    category: 'coaching',
    tags: ['ИИ Тренер', 'Вода']
  }
];

export function loadNotes(userEmail?: string): NoteItem[] {
  const prefix = getUserKeyPrefix(userEmail);
  const saved = localStorage.getItem(prefix + 'notes');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return DEFAULT_NOTES;
    }
  }
  return DEFAULT_NOTES;
}

export function saveNotes(notes: NoteItem[], userEmail?: string) {
  const prefix = getUserKeyPrefix(userEmail);
  localStorage.setItem(prefix + 'notes', JSON.stringify(notes));
  pushLocalDataToCloud(userEmail);
}

// Cloud Database Synchronization Helpers
export async function pushLocalDataToCloud(userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;

  const prefix = getUserKeyPrefix(activeEmail);
  const profile = loadProfile(activeEmail);
  const meals = loadMealLogs(activeEmail);
  const workouts = loadWorkoutLogs(activeEmail);
  const weights = loadWeightLogs(activeEmail);
  const favorites = loadFavorites(activeEmail);
  const notes = loadNotes(activeEmail);

  // Collect water and steps from localStorage for all dates
  const waterMap: Record<string, number> = {};
  const stepsMap: Record<string, number> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key.startsWith(`${prefix}water_`)) {
      const dateStr = key.replace(`${prefix}water_`, '');
      const val = parseInt(localStorage.getItem(key) || '0', 10);
      if (dateStr && !isNaN(val)) waterMap[dateStr] = val;
    }
    if (key.startsWith(`${prefix}steps_`)) {
      const dateStr = key.replace(`${prefix}steps_`, '');
      const val = parseInt(localStorage.getItem(key) || '0', 10);
      if (dateStr && !isNaN(val)) stepsMap[dateStr] = val;
    }
  }

  try {
    await fetch('/api/sync/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: activeEmail,
        profile,
        meals,
        workouts,
        weights,
        water: waterMap,
        steps: stepsMap,
        favorites,
        notes
      })
    });
  } catch (e) {
    console.warn('Background cloud push error:', e);
  }
}

export async function fetchAndApplyCloudData(userEmail: string): Promise<boolean> {
  const activeEmail = (userEmail || '').trim().toLowerCase();
  if (!activeEmail) return false;

  const prefix = getUserKeyPrefix(activeEmail);

  try {
    const res = await fetch(`/api/sync/get?email=${encodeURIComponent(activeEmail)}`);
    if (!res.ok) return false;
    const json = await res.json();

    if (json.success && json.exists && json.data) {
      const { profile, meals, workouts, weights, water, steps, favorites, notes } = json.data;

      if (profile) {
        localStorage.setItem(prefix + 'profile', JSON.stringify(profile));
      }
      if (meals) {
        localStorage.setItem(prefix + 'meals', JSON.stringify(meals));
      }
      if (workouts) {
        localStorage.setItem(prefix + 'workouts', JSON.stringify(workouts));
      }
      if (weights) {
        localStorage.setItem(prefix + 'weights', JSON.stringify(weights));
      }
      if (favorites) {
        localStorage.setItem(prefix + 'favorites', JSON.stringify(favorites));
      }
      if (notes) {
        localStorage.setItem(prefix + 'notes', JSON.stringify(notes));
      }
      if (water && typeof water === 'object') {
        Object.entries(water).forEach(([dateStr, amount]) => {
          localStorage.setItem(`${prefix}water_${dateStr}`, String(amount));
        });
      }
      if (steps && typeof steps === 'object') {
        Object.entries(steps).forEach(([dateStr, count]) => {
          localStorage.setItem(`${prefix}steps_${dateStr}`, String(count));
        });
      }
      return true;
    } else {
      // If server has no record for this user, upload existing local storage to server
      await pushLocalDataToCloud(activeEmail);
      return false;
    }
  } catch (e) {
    console.warn('Cloud sync fetch error:', e);
    return false;
  }
}

// Sample mock data for pleasant initial showcase
function getSampleMealLogs(): MealLog[] {
  const today = getTodayString();
  return [
    {
      id: 'm1',
      date: today,
      title: 'Овсяная каша с миндалем и ягодами',
      meal_type: 'breakfast',
      calories: 380,
      proteins_g: 14,
      fats_g: 8,
      carbs_g: 62,
      fiber_g: 8,
      photo_url: 'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=300&q=80',
      ai_comment: 'Овсяная каша со свежими ягодами содержит высокий уровень растворимой клетчатки (бета-глюкан) и полезные жиры миндаля, обеспечивая стабильный уровень сахара в крови на все утро.',
      confidence: 0.94,
      logged_at: '08:30'
    },
    {
      id: 'm2',
      date: today,
      title: 'Куриная грудка гриль с киноа и авокадо',
      meal_type: 'lunch',
      calories: 560,
      proteins_g: 48,
      fats_g: 16,
      carbs_g: 54,
      fiber_g: 9,
      photo_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=300&q=80',
      ai_comment: 'Идеальный сбалансированный обед: 48г полноценного белка куриной грудки для мышц, полезные мононенасыщенные жиры авокадо и медленные углеводы киноа.',
      confidence: 0.96,
      logged_at: '13:15'
    },
    {
      id: 'm3',
      date: today,
      title: 'Протеиновый смузи с бананом',
      meal_type: 'snack',
      calories: 240,
      proteins_g: 26,
      fats_g: 3,
      carbs_g: 28,
      fiber_g: 4,
      ai_comment: 'Быстроусвояемый протеин в сочетании с калием и углеводами банана — отличный вариант перекуса до или после тренировки.',
      confidence: 0.92,
      logged_at: '16:45'
    }
  ];
}

function getSampleWorkoutLogs(): WorkoutLog[] {
  const today = getTodayString();
  return [
    {
      id: 'w1',
      date: today,
      title: 'Силовая фуллбоди в зале',
      type: 'strength',
      calories_burned: 300,
      duration_minutes: 45,
      logged_at: '18:00'
    }
  ];
}

function getSampleWeightLogs(): WeightLog[] {
  const today = new Date();
  const logs: WeightLog[] = [];
  let baseWeight = 80.2;
  
  for (let i = 14; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    baseWeight -= (Math.random() * 0.2 - 0.08); // general downward trend
    logs.push({
      id: `weight_${i}`,
      date: dateStr,
      weight_kg: Number(baseWeight.toFixed(1)),
      logged_at: dateStr
    });
  }
  return logs;
}
