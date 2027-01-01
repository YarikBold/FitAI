import {calculateKbzhu} from './nutrition';
import {
  UserProfile,
  MealLog,
  WorkoutLog,
  WeightLog,
  FavoriteMeal,
  WorkoutPlan,
  NoteItem,
  FastingLog,
} from '../types';
import { initSupabase } from './supabase';
import { notifySyncStart, notifySyncSuccess, notifySyncError } from './syncStatus';

export const DEFAULT_WORKOUT_PLAN: WorkoutPlan = {
  weekly_frequency: 3,
  focus: 'Снижение веса и рельеф',
  schedule: [
    {
      day: 'Понедельник',
      workout_name: 'Силовая фуллбоди',
      type: 'strength',
      estimated_calories_burn: 350,
      exercises: [
        { name: 'Приседания со штангой / гантелями', sets: 3, reps: '12-15' },
        { name: 'Жим гантелей лежа', sets: 3, reps: '10-12' },
        { name: 'Тяга верхнего блока / Подтягивания', sets: 3, reps: '10-12' },
        { name: 'Планка', sets: 3, reps: '45 сек' },
      ],
    },
    {
      day: 'Среда',
      workout_name: 'Интервальное кардио (HIIT)',
      type: 'hiit',
      estimated_calories_burn: 300,
      exercises: [
        { name: 'Бёрпи (Burpees)', sets: 4, reps: '45 сек' },
        { name: 'Скалолаз (Mountain Climbers)', sets: 4, reps: '45 сек' },
        { name: 'Прыжки Запрыгивания / Jumping Jacks', sets: 4, reps: '60 сек' },
        { name: 'Заминка и стретчинг', sets: 1, reps: '10 мин' },
      ],
    },
    {
      day: 'Пятница',
      workout_name: 'Фитнес & КОР',
      type: 'strength',
      estimated_calories_burn: 320,
      exercises: [
        { name: 'Выпады назад', sets: 3, reps: '12 на ногу' },
        { name: 'Отжимания от пола', sets: 3, reps: '12-15' },
        { name: 'Румынская тяга', sets: 3, reps: '12-15' },
        { name: 'Скручивания на пресс', sets: 3, reps: '20' },
      ],
    },
  ],
};

const initialTargets = calculateKbzhu(26,'male',78.5,180,'moderate','lose',0.6);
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
  target_calories: initialTargets.target_calories,
  macros: initialTargets.macros,
  water_ml: initialTargets.water_ml,
  daily_steps: 8000,
  workout_plan: DEFAULT_WORKOUT_PLAN,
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
    icon: 'soup',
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
    icon: 'chicken',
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
    icon: 'dairy',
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
    icon: 'fish',
  },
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

// Safe storage fallbacks for Safari Private Browsing mode where localStorage throws SecurityError
const memoryStore: Record<string, string> = {};
const volatileKeys = new Set<string>();

export const safeLocalStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (volatileKeys.has(key)) return memoryStore[key] ?? null;
        return window.localStorage.getItem(key);
      }
    } catch (e) {
      console.warn('localStorage getItem blocked, using memory fallback:', e);
    }
    return memoryStore[key] ?? null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        volatileKeys.delete(key);
      }
    } catch (e) {
      volatileKeys.add(key);
      console.warn('localStorage setItem blocked, using memory fallback:', e);
    }
    memoryStore[key] = value;
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn('localStorage removeItem blocked:', e);
    }
    volatileKeys.delete(key);
    delete memoryStore[key];
  },
  keys(): string[] {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keys = new Set(volatileKeys);
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key !== null) keys.add(key);
        }
        return [...keys];
      }
    } catch (e) {
      // fallback
    }
    return Object.keys(memoryStore);
  },
};

export const safeSessionStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
    } catch (e) {
      console.warn('sessionStorage getItem blocked:', e);
    }
    return memoryStore[`sess_${key}`] ?? null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn('sessionStorage setItem blocked:', e);
    }
    memoryStore[`sess_${key}`] = value;
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch (e) {
      console.warn('sessionStorage removeItem blocked:', e);
    }
    delete memoryStore[`sess_${key}`];
  },
};

// Active user session management
export function loadActiveUserEmail(): string | null {
  return (
    safeSessionStorage.getItem('calzen_active_user_email') ||
    safeLocalStorage.getItem('calzen_active_user_email')
  );
}

export function loadActiveUserId(): string | null {
  return (
    safeSessionStorage.getItem('calzen_active_user_id') || safeLocalStorage.getItem('calzen_active_user_id')
  );
}

export function saveActiveUserEmail(email: string, rememberMe: boolean = true, userId?: string) {
  safeSessionStorage.setItem('calzen_active_user_email', email);
  if (userId) {
    safeSessionStorage.setItem('calzen_active_user_id', userId);
  }
  if (rememberMe) {
    safeLocalStorage.setItem('calzen_active_user_email', email);
    if (userId) {
      safeLocalStorage.setItem('calzen_active_user_id', userId);
    }
  } else {
    safeLocalStorage.removeItem('calzen_active_user_email');
    safeLocalStorage.removeItem('calzen_active_user_id');
  }
}

export function clearActiveUserEmail() {
  safeSessionStorage.removeItem('calzen_active_user_email');
  safeLocalStorage.removeItem('calzen_active_user_email');
  safeSessionStorage.removeItem('calzen_active_user_id');
  safeLocalStorage.removeItem('calzen_active_user_id');
}

export async function performCompleteSignOut() {
  try {
    const supabase = initSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch (e) {
    console.warn('Supabase sign out error:', e);
  }
  clearActiveUserEmail();
}

export function getUserKeyPrefix(userIdentifier?: string): string {
  const activeKey = (userIdentifier || loadActiveUserEmail() || 'anonymous').trim().toLowerCase();
  const sanitized = encodeURIComponent(activeKey) + '_' + (loadActiveUserId() || 'no-session');
  return `fitai_v2_${sanitized}_`;
}

// Get default baseline profile for an email
export function getDefaultProfileForEmail(userEmail?: string): UserProfile {
  const clean = (userEmail || '').trim().toLowerCase();

  return {
    ...DEFAULT_PROFILE,
    id: 'prof_' + Date.now(),
    user_id: clean || 'user',
    name: clean ? clean.split('@')[0] : 'Пользователь',
  };
}

export { calculateKbzhu };
// Calculate dynamic daily calorie and macro target per day of week (Zig-zag cycling)
export function getDailyTargetForDate(
  dateStr: string,
  baseTargetCalories: number,
  baseMacros: { proteins_g: number; fats_g: number; carbs_g: number; fiber_g: number },
) {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    return {
      dayName: '',
      targetCalories: baseTargetCalories,
      macros: baseMacros,
      offset: 0,
    };
  }

  const dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  // Offsets for [Sun, Mon, Tue, Wed, Thu, Fri, Sat] summing to 0
  const dayOffsets = [-50, -100, -50, +30, -70, +60, +180];
  const dayTargetCalories = Math.max(1200, baseTargetCalories + (dayOffsets[dayOfWeek] || 0));
  const offset = dayTargetCalories - baseTargetCalories;
  const extraCarbs = Math.round(offset / 4);

  const dayMacros = {
    proteins_g: baseMacros.proteins_g,
    fats_g: baseMacros.fats_g,
    carbs_g: Math.max(30, baseMacros.carbs_g + extraCarbs),
    fiber_g: baseMacros.fiber_g,
  };

  const dayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

  return {
    dayName: dayNames[dayOfWeek],
    targetCalories: dayTargetCalories,
    macros: dayMacros,
    offset,
  };
}



// Local Storage Wrappers
export function loadProfile(userEmail?: string): UserProfile {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'profile');

  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // fallback
    }
  }

  // Generic clean profile for new custom user
  const customProfile: UserProfile = {
    ...DEFAULT_PROFILE,
    id: 'prof_' + Date.now(),
    user_id: activeEmail || 'user',
    name:
      (activeEmail !== 'demo' && safeSessionStorage.getItem('fitai_display_' + loadActiveUserId())) ||
      (activeEmail ? activeEmail.split('@')[0] : 'Пользователь'),
  };

  return customProfile;
}

export function saveProfile(profile: UserProfile, userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  const updatedProfile = {
    ...profile,
    user_id: activeEmail,
    updated_at: Date.now(),
  };
  safeLocalStorage.setItem(prefix + 'profile', JSON.stringify(updatedProfile));
  queueSave(activeEmail);
}

export function loadMealLogs(userEmail?: string): MealLog[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'meals');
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
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(prefix + 'meals', JSON.stringify(meals));
  queueSave(activeEmail);
}

export function loadWorkoutLogs(userEmail?: string): WorkoutLog[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'workouts');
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
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(prefix + 'workouts', JSON.stringify(workouts));
  queueSave(activeEmail);
}

export function loadWeightLogs(userEmail?: string): WeightLog[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'weights');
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
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(prefix + 'weights', JSON.stringify(weights));
  queueSave(activeEmail);
}

export function loadWaterIntake(date: string, userEmail?: string): number {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(`${prefix}water_${date}`);
  return saved ? parseInt(saved, 10) || 0 : 0;
}

export function saveWaterIntake(date: string, amountMl: number, userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(`${prefix}water_${date}`, amountMl.toString());
  queueSave(activeEmail);
}

export function loadSteps(date: string, userEmail?: string): number {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(`${prefix}steps_${date}`);
  return saved ? parseInt(saved, 10) || 0 : 0;
}

export function saveSteps(date: string, steps: number, userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(`${prefix}steps_${date}`, steps.toString());
  queueSave(activeEmail);
}

function deduplicateFavorites(favs: FavoriteMeal[]): FavoriteMeal[] {
  const seen = new Set<string>();
  const result: FavoriteMeal[] = [];
  for (const item of favs) {
    if (!item || !item.title) continue;
    const key = item.title.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

export function loadFavorites(userEmail?: string): FavoriteMeal[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'favorites');
  const defaults = activeEmail === 'demo' ? DEFAULT_FAVORITES : [];
  let list: FavoriteMeal[] = defaults;
  if (saved) {
    try {
      list = JSON.parse(saved);
    } catch {
      list = defaults;
    }
  }
  return deduplicateFavorites(list);
}

export function saveFavorites(favs: FavoriteMeal[], userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  const uniqueFavs = deduplicateFavorites(favs);
  safeLocalStorage.setItem(prefix + 'favorites', JSON.stringify(uniqueFavs));
  queueSave(activeEmail);
}

export const DEFAULT_NOTES: NoteItem[] = [
  {
    id: 'note_1',
    title: 'Рекомендация ИИ по гидратации',
    content: 'Пейте не менее 500 мл чистой воды сразу после пробуждения для ускорения метаболизма.',
    created_at: new Date().toLocaleDateString('ru-RU'),
    category: 'coaching',
    tags: ['ИИ Тренер', 'Вода'],
  },
];

function deduplicateNotes(notes: NoteItem[]): NoteItem[] {
  const seen = new Set<string>();
  const result: NoteItem[] = [];
  for (const item of notes) {
    if (!item || !item.title) continue;
    const key = (item.title + '_' + (item.content || '')).trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

export function loadNotes(userEmail?: string): NoteItem[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'notes');
  let list: NoteItem[] = activeEmail === 'demo' ? DEFAULT_NOTES : [];
  if (saved) {
    try {
      list = JSON.parse(saved);
    } catch {
      list = activeEmail === 'demo' ? DEFAULT_NOTES : [];
    }
  }
  return deduplicateNotes(list);
}

export function saveNotes(notes: NoteItem[], userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  const uniqueNotes = deduplicateNotes(notes);
  safeLocalStorage.setItem(prefix + 'notes', JSON.stringify(uniqueNotes));
  queueSave(activeEmail);
}

export function loadFastingLogs(userEmail?: string): FastingLog[] {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  const prefix = getUserKeyPrefix(activeEmail);
  const saved = safeLocalStorage.getItem(prefix + 'fasting_logs');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fallback
    }
  }
  return [];
}

export function saveFastingLogs(logs: FastingLog[], userEmail?: string) {
  const activeEmail = (userEmail || loadActiveUserEmail() || '').trim().toLowerCase();
  if (!activeEmail) return;
  const prefix = getUserKeyPrefix(activeEmail);
  safeLocalStorage.setItem(prefix + 'fasting_logs', JSON.stringify(logs));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('calzen_fasting_updated', { detail: { email: activeEmail, logs } }));
  }

  queueSave(activeEmail);
}

export function loadActiveFastingLog(userEmail?: string): FastingLog | null {
  const logs = loadFastingLogs(userEmail);
  return logs.find((log) => log.status === 'active') || null;
}

type Snapshot = {
  profile: UserProfile;
  meals: MealLog[];
  workouts: WorkoutLog[];
  weights: WeightLog[];
  favorites: FavoriteMeal[];
  notes: NoteItem[];
  fasting_logs: FastingLog[];
  water: Record<string, number>;
  steps: Record<string, number>;
};
const collections = ['meals', 'workouts', 'weights', 'favorites', 'notes', 'fasting_logs'] as const;
function hasTemporaryFields(prefix: string) {
  return [...volatileKeys].some((key) => {
    if (!key.startsWith(prefix)) return false;
    const field = key.slice(prefix.length);
    return (
      field === 'profile' ||
      collections.some((name) => field === name) ||
      /^(water|steps)_\d{4}-\d{2}-\d{2}$/.test(field)
    );
  });
}

export function hasUnsavedChanges(email: string) {
  const prefix = getUserKeyPrefix(email);
  const key = prefix + 'pending';
  return (
    (email === 'demo' || !!safeLocalStorage.getItem(key)) &&
    (volatileKeys.has(key) || hasTemporaryFields(prefix))
  );
}

// Never stamp an incomplete disk cache as current. On reload fetch the full cloud
// snapshot, even if this tab successfully uploaded its in-memory copy.
function saveVersion(prefix: string, version: number) {
  const key = prefix + 'version';
  if (hasTemporaryFields(prefix)) {
    safeLocalStorage.removeItem(key);
    memoryStore[key] = String(version);
    volatileKeys.add(key);
  } else {
    safeLocalStorage.setItem(key, String(version));
  }
}

function markSaved(prefix: string, version: number, revision: string | null) {
  saveVersion(prefix, version);
  const key = prefix + 'pending';
  if (revision === safeLocalStorage.getItem(key)) safeLocalStorage.removeItem(key);
  window.dispatchEvent(new Event('fitai-storage'));
}

function capture(email: string, prefix: string): Snapshot {
  const snapshot: Snapshot = {
    profile: loadProfile(email),
    meals: loadMealLogs(email),
    workouts: loadWorkoutLogs(email),
    weights: loadWeightLogs(email),
    favorites: loadFavorites(email),
    notes: loadNotes(email),
    fasting_logs: loadFastingLogs(email),
    water: {},
    steps: {},
  };
  for (const key of safeLocalStorage.keys()) {
    if (!key.startsWith(prefix)) continue;
    const match = /^(water|steps)_(\d{4}-\d{2}-\d{2})$/.exec(key.slice(prefix.length));
    if (match) snapshot[match[1] as 'steps' | 'water'][match[2]] = Number(safeLocalStorage.getItem(key)) || 0;
  }
  return snapshot;
}
function restore(email: string, prefix: string, s: Snapshot) {
  if (!s?.profile || !s.water || !s.steps || collections.some((k) => !Array.isArray(s[k]))) throw Error();
  for (const key of ['profile', ...collections] as const)
    safeLocalStorage.setItem(prefix + key, JSON.stringify(s[key]));
  for (const kind of ['water', 'steps'] as const) {
    for (const k of safeLocalStorage.keys()) {
      if (k.startsWith(prefix + kind + '_') && !(k.slice(prefix.length + kind.length + 1) in s[kind]))
        safeLocalStorage.removeItem(k);
    }
    for (const [date, value] of Object.entries(s[kind]))
      safeLocalStorage.setItem(prefix + kind + '_' + date, String(value));
  }
  window.dispatchEvent(
    new CustomEvent('calzen_fasting_updated', { detail: { email, logs: s.fasting_logs } }),
  );
}

const conflict = 'Дневник изменился на другом устройстве. Локальная копия сохранена. Запись приостановлена.';
export type DiaryConflict = {
  uid: string;
  version: number;
  revision: string;
  differences: string[];
};
function compareDiaries(local: Snapshot, remote: Snapshot) {
  const labels = {
    profile: 'Профиль',
    meals: 'Питание',
    workouts: 'Тренировки',
    weights: 'Вес',
    favorites: 'Избранное',
    notes: 'Заметки',
    fasting_logs: 'Голодания',
    water: 'Вода',
    steps: 'Шаги',
  };
  return (Object.keys(labels) as (keyof Snapshot)[]).flatMap((key) => {
    const a = local[key],
      b = remote[key];
    if (JSON.stringify(a) === JSON.stringify(b)) return [];
    return [
      key === 'profile'
        ? 'Настройки профиля различаются'
        : labels[key] + ' — ' + Object.keys(a).length + ' / ' + Object.keys(b).length,
    ];
  });
}
type Resolution = DiaryConflict & { keep: 'local' | 'remote' };
const pending = new Map<string, Promise<boolean>>();
function queueSave(email: string) {
  if (email === 'demo') {
    window.dispatchEvent(new Event('fitai-storage'));
    return;
  }
  if (email !== loadActiveUserEmail()) return;
  const prefix = getUserKeyPrefix(email);
  const key = prefix + 'pending';
  const revision = crypto.randomUUID();
  if (hasTemporaryFields(prefix)) {
    // Keep an older durable pending edit intact until the upload succeeds.
    memoryStore[key] = revision;
    volatileKeys.add(key);
  } else {
    safeLocalStorage.setItem(key, revision);
  }
  window.dispatchEvent(new Event('fitai-storage'));
  void pushLocalDataToCloud(email);
}
export function pushLocalDataToCloud(
  email = loadActiveUserEmail() || '',
  uid = loadActiveUserId() || '',
  choice?: Resolution,
): Promise<boolean> {
  if (email === 'demo' || !uid || !email || uid !== loadActiveUserId() || email !== loadActiveUserEmail())
    return Promise.resolve(false);
  const existing = pending.get(uid);
  if (existing) return choice ? existing.then(() => pushLocalDataToCloud(email, uid, choice)) : existing;
  const prefix = getUserKeyPrefix(email);
  const task = syncAccount(email, uid, prefix, choice).finally(() => {
    pending.delete(uid);
  });
  pending.set(uid, task);
  return task;
}
export const fetchAndApplyCloudData = pushLocalDataToCloud;

async function syncAccount(email: string, uid: string, prefix: string, choice?: Resolution) {
  notifySyncStart();
  try {
    if (!navigator.onLine) throw Error();
    const sb = initSupabase();
    if (!sb) throw Error();
    const session = (await sb.auth.getSession()).data.session;
    if (session?.user.id !== uid || session.user.email?.toLowerCase() !== email) throw Error();
    const current = () => loadActiveUserId() === uid && loadActiveUserEmail() === email;
    const marker = () => safeLocalStorage.getItem(prefix + 'pending');
    const { data: row, error } = await sb
      .from('fitai_diaries')
      .select('version,payload')
      .eq('user_id', uid)
      .maybeSingle();
    if (error || !current()) throw Error();
    let version = Number(safeLocalStorage.getItem(prefix + 'version') || 0);
    if ((row?.version || 0) < version) throw Error(conflict);
    if (row && row.version !== version) {
      const revision = marker();
      if (revision) {
        const differences = compareDiaries(capture(email, prefix), row.payload);
        if (choice?.uid !== uid || choice.version !== row.version || choice.revision !== revision) {
          window.dispatchEvent(
            new CustomEvent('fitai-conflict', {
              detail: { uid, revision, version: row.version, differences },
            }),
          );
          throw Error(conflict);
        }
      }
      version = row.version;
      if (!revision || choice?.keep === 'remote') {
        restore(email, prefix, row.payload);
        markSaved(prefix, version, revision);
      }
      // Keeping local uses the freshly read version for a conditional update.
      // Persist it only if the write succeeds.
    }
    // A verified account starts with just its own FitAI snapshot. Legacy CalZen
    // history and settings require separate, explicit owner consent.
    while (marker()) {
      if (!current()) throw Error();
      const revision = marker();
      const payload = capture(email, prefix);
      const table = sb.from('fitai_diaries');
      const request =
        version === 0
          ? table.insert({ user_id: uid, version: 1, payload })
          : table
              .update({ version: version + 1, payload })
              .eq('user_id', uid)
              .eq('version', version);
      const saved = await request.select('version').maybeSingle();
      if (saved.error?.code === '23505' || (!saved.error && !saved.data)) throw Error(conflict);
      if (saved.error || !saved.data) throw Error();
      version = saved.data.version;
      markSaved(prefix, version, revision);
    }
    notifySyncSuccess();
    return true;
  } catch (e) {
    notifySyncError(
      e instanceof Error && e.message === conflict
        ? conflict
        : 'Не удалось синхронизировать дневник. Попробуйте ещё раз.',
    );
    return false;
  }
}
