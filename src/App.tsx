import { Gym } from './components/Gym';
import { LinkedWorkouts, useLinkedWorkouts } from './components/LinkedWorkouts';
import { useTabSwipe } from './hooks/useTabSwipe';
import { apiFetch } from './lib/supabase';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { Droplet, Trophy, Lock, X, Camera, Mic } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Header } from './components/Header';
import { CalendarBar } from './components/CalendarBar';
import { FastingBanner } from './components/FastingBanner';
import { CalorieWidget } from './components/CalorieWidget';
import { ActivityGrid } from './components/ActivityGrid';
import { DailyFeed } from './components/DailyFeed';
import { WorkoutScheduleTab } from './components/WorkoutScheduleTab';
import { BottomSheet, DiaryNav, type DiaryTab, type SheetPage } from './components/BottomSheet';

import { LoginScreen } from './components/LoginScreen';
import { FoodScannerModal } from './components/FoodScannerModal';
import { VoiceTextModal } from './components/VoiceTextModal';
import { WorkoutModal } from './components/WorkoutModal';
import { WeightModal } from './components/WeightModal';
import { FavoritesModal } from './components/FavoritesModal';
import { ProfileModal } from './components/ProfileModal';
import { WaterModal } from './components/WaterModal';
import { SupabaseModal } from './components/SupabaseModal';
import { CoachTab } from './components/CoachTab';
import { RecipeGeneratorModal } from './components/RecipeGeneratorModal';
import { recentWeights } from './lib/progress';

import { useNotificationScheduler } from './hooks/useNotificationScheduler';
import { WorkoutProvider } from './context/WorkoutContext';
import { useTelegram, useTelegramBack } from './lib/miniApp';
import { ImportWorkouts } from './components/ImportWorkouts';

import {
  UserProfile,
  MealLog,
  WorkoutLog,
  WeightLog,
  FavoriteMeal,
  WorkoutPlan,
  MacroNutrients,
  NoteItem,
} from './types';

import {
  getTodayString,
  hasUnsavedChanges,
  loadActiveUserEmail,
  loadActiveUserId,
  saveActiveUserEmail,
  clearActiveUserEmail,
  performCompleteSignOut,
  loadProfile,
  saveProfile,
  loadMealLogs,
  saveMealLogs,
  loadWorkoutLogs,
  saveWorkoutLogs,
  loadWeightLogs,
  saveWeightLogs,
  loadWaterIntake,
  saveWaterIntake,
  loadSteps,
  saveSteps,
  loadFavorites,
  saveFavorites,
  loadNotes,
  saveNotes,
  getDailyTargetForDate,
  safeLocalStorage,
  safeSessionStorage,
  type DiaryConflict,
  fetchAndApplyCloudData,
  pushLocalDataToCloud,
} from './lib/storage';

import { watchTelegram } from './lib/telegram';
import { initSupabase } from './lib/supabase';

export default function App() {
  useTelegram();
  const [demo, setDemo] = useState(false);
  const [account, setAccount] = useState<{ id: string; email: string } | null>();
  useEffect(() => {
    const sb = initSupabase();
    if (!sb) {
      setAccount(null);
      return;
    }
    let generation = 0;
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, session) => {
      const current = ++generation;
      if (!session) {
        clearActiveUserEmail();
        setAccount(null);
        return;
      }
      // Do not keep one diary mounted while a different session is verified.
      setAccount((previous) => (previous?.id === session.user.id ? previous : undefined));
      setTimeout(async () => {
        if (current !== generation) return;
        try {
          const {
            data: { user },
          } = await sb.auth.getUser(session.access_token);
          if (current !== generation) return;
          if (!user?.email || !user.email_confirmed_at || user.id !== session.user.id) {
            clearActiveUserEmail();
            setAccount(null);
            return;
          }
          const email = user.email.toLowerCase();
          saveActiveUserEmail(email, true, user.id);
          // Display only. Ownership is always determined by the verified UUID.
          const name = user.user_metadata?.display_name;
          if (typeof name === 'string' && name.trim())
            safeSessionStorage.setItem('fitai_display_' + user.id, name.trim().slice(0, 80));
          setDemo(false);
          setAccount({ id: user.id, email });
        } catch {
          if (current === generation) {
            clearActiveUserEmail();
            setAccount(null);
          }
        }
      }, 0);
    });
    return () => {
      ++generation;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    const sb = initSupabase();
    if (!sb || !account) return;
    let active = true;
    async function resume() {
      if (!navigator.onLine || !sb || !account) return;
      try {
        const { data, error } = await sb.auth.getUser();
        if (!active) return;
        if (error && (!error.status || error.status >= 500)) return;
        if (error || data.user?.id !== account.id || !data.user?.email_confirmed_at) {
          clearActiveUserEmail();
          setAccount(null);
          return;
        }
        window.dispatchEvent(new Event('fitai-verified'));
      } catch {
        // A transport failure is not proof of logout. Keep local edits pending.
      }
    }
    window.addEventListener('fitai-activated', resume);
    return () => {
      active = false;
      window.removeEventListener('fitai-activated', resume);
    };
  }, [account]);
  // Keep the first-paint logo in index.html running until the verified screen mounts.
  if (account === undefined) return null;
  if (!account && demo)
    return <Diary currentUserEmail="demo" currentUserId="demo" endDemo={() => setDemo(false)} />;
  if (!account) return <LoginScreen onDemo={() => setDemo(true)} />;
  return <Diary key={account.id} currentUserEmail={account.email} currentUserId={account.id} />;
}
function Diary({
  currentUserEmail,
  currentUserId,
  endDemo,
}: {
  currentUserEmail: string;
  currentUserId: string;
  endDemo?: () => void;
}) {
  useEffect(() => watchTelegram(currentUserId), [currentUserId]);
  const [temporary, setTemporary] = useState(() => hasUnsavedChanges(currentUserEmail));
  useEffect(() => {
    const update = () => setTemporary(hasUnsavedChanges(currentUserEmail));
    window.addEventListener('fitai-storage', update);
    update();
    return () => window.removeEventListener('fitai-storage', update);
  }, [currentUserEmail]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());

  const [activeTab, setActiveTab] = useState<DiaryTab>('diary');
  const [coachView, setCoachView] = useState<'chat' | 'notes'>('chat');
  function selectTab(tab: DiaryTab) {
    if (tab !== activeTab) {
      setActiveTab(tab);
      const sdk = window.Telegram?.WebApp;
      if (!reduce && sdk?.isVersionAtLeast('6.1')) sdk.HapticFeedback?.selectionChanged();
    }
    window.scrollTo({ top: 0, behavior: tab === activeTab && !reduce ? 'smooth' : 'instant' });
  }

  // Core Application State (strictly scoped per user)
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile(currentUserEmail || undefined));
  const [meals, setMeals] = useState<MealLog[]>(() => loadMealLogs(currentUserEmail || undefined));
  const [manualWorkouts, setWorkouts] = useState<WorkoutLog[]>(() =>
    loadWorkoutLogs(currentUserEmail || undefined),
  );
  const linkedFeed = useLinkedWorkouts(!endDemo, activeTab === 'schedule');
  const fromSource = new Set(linkedFeed.rows.map((w) => w.id));
  const workouts = [...linkedFeed.rows, ...manualWorkouts.filter((w) => !fromSource.has(w.id))];
  const [weights, setWeights] = useState<WeightLog[]>(() => loadWeightLogs(currentUserEmail || undefined));
  const [waterMl, setWaterMl] = useState<number>(() =>
    loadWaterIntake(getTodayString(), currentUserEmail || undefined),
  );
  const [stepsCount, setStepsCount] = useState<number>(() =>
    loadSteps(getTodayString(), currentUserEmail || undefined),
  );
  const [favorites, setFavorites] = useState<FavoriteMeal[]>(() =>
    loadFavorites(currentUserEmail || undefined),
  );
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes(currentUserEmail || undefined));

  // Smart Push Notification scheduler (14:00, 19:00, 21:00, 2-day reactivation & timers)
  useNotificationScheduler({
    foodLogs: meals,
    userEmail: currentUserEmail || undefined,
  });

  // Reload data when active user changes
  const reloadUserData = (email: string, userId?: string) => {
    if (!email) return;
    setProfile(loadProfile(email));
    setMeals(loadMealLogs(email));
    setWorkouts(loadWorkoutLogs(email));
    setWeights(loadWeightLogs(email));
    setWaterMl(loadWaterIntake(selectedDate, email));
    setStepsCount(loadSteps(selectedDate, email));
    setFavorites(loadFavorites(email));
    setNotes(loadNotes(email));
  };

  // Modals Visibility States
  const [sheet, setSheet] = useState<SheetPage | null>(null);
  const [fromMenu, setFromMenu] = useState(false);
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduce(preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  function openSheet(page: SheetPage) {
    if (selectedDate > getTodayString()) return;
    setFromMenu(false);
    setSheet(page);
  }
  const [foodScannerModal, setFoodScannerModal] = useState<{ isOpen: boolean; mode: 'camera' | 'gallery' }>({
    isOpen: false,
    mode: 'camera',
  });
  const [isVoiceTextOpen, setIsVoiceTextOpen] = useState(false);
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState(false);
  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false);
  const [isWaterModalOpen, setIsWaterModalOpen] = useState(false);
  const [isFavoritesModalOpen, setIsFavoritesModalOpen] = useState(false);
  const [Charts, setCharts] = useState<typeof import('./components/ProgressTab').ProgressTab>();
  const [chartFailed, setChartFailed] = useState(false);
  const [preview, setPreview] = useState<DiaryTab>();
  const showStats = activeTab === 'stats' || preview === 'stats';
  useEffect(() => {
    if (!showStats || Charts) return;
    let active = true;
    setChartFailed(false);
    import('./components/ProgressTab').then(
      ({ ProgressTab }) => {
        if (active) setCharts(() => ProgressTab);
      },
      () => {
        if (active) setChartFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [showStats, Charts]);
  const [recipeModal, setRecipeModal] = useState<{ isOpen: boolean; initialTab: 'recipe' | 'fridge' }>({
    isOpen: false,
    initialTab: 'recipe',
  });
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);

  const handleSaveNotes = (updatedNotes: NoteItem[]) => {
    setNotes(updatedNotes);
    saveNotes(updatedNotes, currentUserEmail || undefined);
  };

  // AI loading flags
  const [planError, setPlanError] = useState(false);
  const planRequest = useRef<AbortController | null>(null);
  useEffect(() => () => planRequest.current?.abort(), []);
  const [isGeneratingAiPlan, setIsGeneratingAiPlan] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);

  useTelegramBack(activeTab !== 'diary', () => selectTab('diary'));
  const closeOverlay = [
    sheet &&
      (() => {
        if (fromMenu) {
          setFromMenu(false);
          setSheet('menu');
        } else setSheet(null);
      }),
    isVoiceTextOpen && (() => setIsVoiceTextOpen(false)),
    isWorkoutModalOpen && (() => setIsWorkoutModalOpen(false)),
    isWaterModalOpen && (() => setIsWaterModalOpen(false)),
    isWeightModalOpen && (() => setIsWeightModalOpen(false)),
    isFavoritesModalOpen && (() => setIsFavoritesModalOpen(false)),
    isSupabaseModalOpen && (() => setIsSupabaseModalOpen(false)),
    isProfileModalOpen && (() => setIsProfileModalOpen(false)),
    foodScannerModal.isOpen && (() => setFoodScannerModal({ ...foodScannerModal, isOpen: false })),
    recipeModal.isOpen && (() => setRecipeModal({ ...recipeModal, isOpen: false })),
  ].find((close): close is () => void => typeof close === 'function');
  // Notification buttons navigate only. Logging always requires a second, explicit action.
  useEffect(() => {
    const url = new URL(location.href);
    const target = url.searchParams.get('fitai');
    if (!target) return;
    url.searchParams.delete('fitai');
    history.replaceState(history.state, '', url);
    if (target === 'water') setIsWaterModalOpen(true);
    else if (target === 'steps') openSheet('steps');
    else if (target === 'add') openSheet('menu');
    else if (target === 'stats' || target === 'schedule' || target === 'coach') setActiveTab(target);
  }, []);
  const swipe = useTabSwipe(activeTab, selectTab, setPreview, !!closeOverlay);
  useTelegramBack(!!closeOverlay, () => closeOverlay?.());

  // The explicit profile preference takes precedence over the host theme.
  useEffect(() => {
    if (isProfileModalOpen) return;
    function applyTheme() {
      const dark = profile.is_dark_mode ?? window.Telegram?.WebApp?.colorScheme === 'dark';
      document.documentElement.classList.toggle('dark', dark);
      if (profile.is_dark_mode == null) safeLocalStorage.removeItem('fitai_launch_theme');
      else safeLocalStorage.setItem('fitai_launch_theme', dark ? 'dark' : 'light');
      setDark(dark);
    }
    applyTheme();
    window.addEventListener('fitai-theme', applyTheme);
    return () => window.removeEventListener('fitai-theme', applyTheme);
  }, [profile.is_dark_mode, isProfileModalOpen]);

  // Sync with cloud database on load, tab focus, mobile visibility change & periodic background sync
  const isProfileModalOpenRef = useRef(isProfileModalOpen);
  useEffect(() => {
    isProfileModalOpenRef.current = isProfileModalOpen;
  }, [isProfileModalOpen]);

  useEffect(() => {
    if (!currentUserEmail) return;

    let isMounted = true;
    const performSync = async () => {
      await fetchAndApplyCloudData(currentUserEmail, currentUserId || undefined);
      if (isMounted && currentUserEmail && !isProfileModalOpenRef.current) {
        reloadUserData(currentUserEmail, currentUserId || undefined);
      }
    };

    // Initial fetch on user change or mount
    performSync();

    // Auto-sync when user switches back to this browser tab, app window, or Telegram Mini App on mobile
    const handleSyncTrigger = () => {
      if (document.visibilityState === 'visible' && currentUserEmail && !isProfileModalOpenRef.current) {
        performSync();
      }
    };

    window.addEventListener('fitai-verified', handleSyncTrigger);
    window.addEventListener('online', handleSyncTrigger);
    window.addEventListener('focus', handleSyncTrigger);
    window.addEventListener('pageshow', handleSyncTrigger);
    document.addEventListener('visibilitychange', handleSyncTrigger);

    // Periodic background sync every 10 seconds across devices
    const intervalId = setInterval(() => {
      if (currentUserEmail && !isProfileModalOpenRef.current) {
        performSync();
      }
    }, 10000);

    return () => {
      isMounted = false;
      window.removeEventListener('fitai-verified', handleSyncTrigger);
      window.removeEventListener('online', handleSyncTrigger);
      window.removeEventListener('focus', handleSyncTrigger);
      window.removeEventListener('pageshow', handleSyncTrigger);
      document.removeEventListener('visibilitychange', handleSyncTrigger);
      clearInterval(intervalId);
    };
  }, [currentUserEmail, currentUserId, selectedDate]);

  const [conflict, setConflict] = useState<DiaryConflict | null>(null);
  useEffect(() => {
    const onConflict = (event: Event) => {
      const detail = (event as CustomEvent<DiaryConflict>).detail;
      if (detail.uid === currentUserId) setConflict(detail);
    };
    window.addEventListener('fitai-conflict', onConflict);
    return () => window.removeEventListener('fitai-conflict', onConflict);
  }, [currentUserId]);
  async function resolve(keep: 'local' | 'remote') {
    if (!conflict || !window.confirm('Заменить другую версию дневника целиком?')) return;
    if (await pushLocalDataToCloud(currentUserEmail, currentUserId, { ...conflict, keep })) {
      reloadUserData(currentUserEmail, currentUserId);
      setConflict(null);
    }
  }

  const handleManualSync = async () => {
    const ok = await fetchAndApplyCloudData(currentUserEmail, currentUserId);
    if (ok) reloadUserData(currentUserEmail, currentUserId);
    return ok;
  };

  const handleLogout = async () => {
    if (endDemo) {
      endDemo();
      return;
    }
    await pushLocalDataToCloud(currentUserEmail);
    await performCompleteSignOut();
  };

  // Celebration Achievement Toast State
  const [achievementToast, setAchievementToast] = useState<{
    title: string;
    message: string;
    type: 'water' | 'steps';
  } | null>(null);

  const triggerGoalCelebration = (type: 'water' | 'steps', title: string, message: string) => {
    setAchievementToast({ title, message, type });
    setTimeout(() => {
      setAchievementToast(null);
    }, 4500);

    if (reduce) return;
    const colors =
      type === 'water'
        ? ['#3b82f6', '#60a5fa', '#93c5fd', '#38bdf8', '#0ea5e9', '#ffffff']
        : ['#f97316', '#eab308', '#f59e0b', '#10b981', '#3b82f6', '#ffffff'];

    // Initial center fireworks burst
    confetti({
      particleCount: 85,
      spread: 110,
      origin: { y: 0.55 },
      colors,
    });

    // Secondary side cannons burst after 250ms
    setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 65,
        origin: { x: 0.05, y: 0.65 },
        colors,
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 65,
        origin: { x: 0.95, y: 0.65 },
        colors,
      });
    }, 250);
  };

  // Tracking refs to detect crossing the goal line
  const isInitialLoadRef = useRef(true);
  const prevWaterRef = useRef<number>(waterMl);
  const prevStepsRef = useRef<number>(stepsCount);

  // Load water & steps whenever selectedDate or currentUserEmail changes
  useEffect(() => {
    isInitialLoadRef.current = true;
    const loadedWater = loadWaterIntake(selectedDate, currentUserEmail || undefined);
    const loadedSteps = loadSteps(selectedDate, currentUserEmail || undefined);
    setWaterMl(loadedWater);
    setStepsCount(loadedSteps);
    prevWaterRef.current = loadedWater;
    prevStepsRef.current = loadedSteps;
  }, [selectedDate, currentUserEmail]);

  // Check water goal achievement trigger
  useEffect(() => {
    if (isInitialLoadRef.current) return;
    const targetWater = profile.water_ml || 2500;
    const prevWater = prevWaterRef.current;
    if (prevWater < targetWater && waterMl >= targetWater && waterMl > 0) {
      triggerGoalCelebration(
        'water',
        'Дневная норма воды выполнена!',
        `Вы выпили ${waterMl} мл из ${targetWater} мл. Отличный водный баланс!`,
      );
    }
    prevWaterRef.current = waterMl;
  }, [waterMl, profile.water_ml]);

  // Check step goal achievement trigger
  useEffect(() => {
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
      return;
    }
    const targetSteps = profile.daily_steps || profile.steps_target || 10000;
    const prevSteps = prevStepsRef.current;
    if (prevSteps < targetSteps && stepsCount >= targetSteps && stepsCount > 0) {
      triggerGoalCelebration(
        'steps',
        'Цель по шагам достигнута!',
        `Вы прошли ${stepsCount.toLocaleString('ru-RU')} из ${targetSteps.toLocaleString('ru-RU')} шагов. Прекрасный активный результат!`,
      );
    }
    prevStepsRef.current = stepsCount;
  }, [stepsCount, profile.steps_target, profile.daily_steps]);

  // Dates with logged activity for calendar ribbon indicators
  const activeDatesWithData = new Set<string>([
    ...meals.map((m) => m.date),
    ...workouts.map((w) => w.date),
    ...weights.map((wt) => wt.date),
  ]);

  // Today's Filtered Logs
  const dailyMeals = meals.filter((m) => m.date === selectedDate);
  const dailyWorkouts = workouts.filter((w) => w.date === selectedDate);
  const dailyWeights = weights.filter((w) => w.date === selectedDate);

  // Check if selected date is in the future
  const isFutureDate = selectedDate > getTodayString();

  // Calculate Totals & Dynamic KBZHU
  const eatenCalories = dailyMeals.reduce((acc, m) => acc + (m.calories || 0), 0);
  const burnedCalories = dailyWorkouts.reduce((acc, w) => acc + (w.calories_burned || 0), 0);
  // Estimate calories burned from steps (approx ~0.04 kcal per step)
  const stepsBurnedCalories = Math.round((stepsCount || 0) * 0.04);
  const totalActiveBurned = burnedCalories + stepsBurnedCalories;

  // Dynamic per-day calorie wave target (Zig-zag cycling)
  const dayTargetInfo = getDailyTargetForDate(
    selectedDate,
    profile.target_calories || 2000,
    profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 },
  );
  const baseDayCalories = dayTargetInfo.targetCalories;
  const baseDayMacros = dayTargetInfo.macros;

  // Additional active workout/steps adjustment
  const extraProteins = Math.round((totalActiveBurned * 0.25) / 4);
  const extraCarbs = Math.round((totalActiveBurned * 0.55) / 4);
  const extraFats = Math.round((totalActiveBurned * 0.2) / 9);

  const dynamicMacrosTarget: MacroNutrients = {
    proteins_g: Math.round(baseDayMacros.proteins_g + extraProteins),
    fats_g: Math.round(baseDayMacros.fats_g + extraFats),
    carbs_g: Math.round(baseDayMacros.carbs_g + extraCarbs),
    fiber_g: baseDayMacros.fiber_g,
  };

  const macrosLogged: MacroNutrients = dailyMeals.reduce(
    (acc, m) => ({
      proteins_g: acc.proteins_g + (m.proteins_g || 0),
      fats_g: acc.fats_g + (m.fats_g || 0),
      carbs_g: acc.carbs_g + (m.carbs_g || 0),
      fiber_g: acc.fiber_g + (m.fiber_g || 0),
    }),
    { proteins_g: 0, fats_g: 0, carbs_g: 0, fiber_g: 0 },
  );

  // Handlers with strict Future Date Lock Guard
  const handleSaveMeal = (mealData: Omit<MealLog, 'id'>) => {
    if (selectedDate > getTodayString()) {
      alert('Запись приёмов пищи на будущие дни заблокирована!');
      return;
    }
    const newMeal: MealLog = {
      ...mealData,
      id: `meal_${Date.now()}`,
    };
    setMeals((prev) => {
      const updated = [newMeal, ...prev];
      saveMealLogs(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleDeleteMeal = (id: string) => {
    setMeals((prev) => {
      const updated = prev.filter((m) => m.id !== id);
      saveMealLogs(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleUpdateMeal = (updatedMeal: MealLog) => {
    setMeals((prev) => {
      const updated = prev.map((m) => (m.id === updatedMeal.id ? updatedMeal : m));
      saveMealLogs(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleSaveWorkout = (workoutData: Omit<WorkoutLog, 'id'>) => {
    if (selectedDate > getTodayString()) {
      alert('Запись тренировок на будущие дни заблокирована!');
      return;
    }
    const newWorkout: WorkoutLog = {
      ...workoutData,
      id: `workout_${Date.now()}`,
    };
    setWorkouts((prev) => {
      const updated = [newWorkout, ...prev];
      saveWorkoutLogs(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleDeleteWorkout = (id: string) => {
    setWorkouts((prev) => {
      const updated = prev.filter((w) => w.id !== id);
      saveWorkoutLogs(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleSaveProfile = (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
    saveProfile(updatedProfile, currentUserEmail || undefined);
  };

  const handleSaveProfileField = (key: keyof UserProfile, value: any) => {
    setProfile((prev) => {
      const updated = { ...prev, [key]: value };
      saveProfile(updated, currentUserEmail || undefined);
      return updated;
    });
  };

  const handleLogWorkoutFromSchedule = (title: string, calories: number, duration: number) => {
    if (selectedDate > getTodayString()) {
      alert('Запись тренировок на будущие дни заблокирована!');
      return;
    }
    const newWorkout: WorkoutLog = {
      id: `workout_${Date.now()}`,
      user_id: currentUserEmail || 'default_user',
      date: selectedDate,
      title,
      calories_burned: calories,
      duration_minutes: duration,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [newWorkout, ...manualWorkouts];
    setWorkouts(updated);
    saveWorkoutLogs(updated, currentUserEmail || undefined);
    alert(`Тренировка "${title}" записана в дневник на ${selectedDate}!`);
  };

  const updateMeasurements = (updated: WeightLog[]) => {
    setWeights(updated);
    saveWeightLogs(updated, currentUserEmail);
    const latest = recentWeights(updated)[0];
    if (latest && latest.id !== recentWeights(weights)[0]?.id && latest.weight_kg !== profile.weight_kg) {
      const next = { ...profile, weight_kg: latest.weight_kg };
      setProfile(next);
      saveProfile(next, currentUserEmail);
    }
  };

  const handleSaveWeight = (weightKg: number) => {
    if (selectedDate > getTodayString()) {
      alert('Запись веса на будущие дни заблокирована!');
      return;
    }
    const newWeight: WeightLog = {
      id: `weight_${Date.now()}`,
      date: selectedDate,
      weight_kg: weightKg,
      logged_at: new Date().toISOString(),
    };
    updateMeasurements([newWeight, ...weights]);
  };

  const handleDeleteWeight = (id: string) => {
    updateMeasurements(weights.filter((w) => w.id !== id));
  };

  const handleAddWater = (amountMl: number) => {
    if (selectedDate > getTodayString()) {
      alert('Запись воды на будущие дни заблокирована!');
      return;
    }
    const updated = waterMl + amountMl;
    setWaterMl(updated);
    saveWaterIntake(selectedDate, updated, currentUserEmail || undefined);
  };

  const handleUpdateWater = (newAmountMl: number) => {
    if (selectedDate > getTodayString()) {
      alert('Запись воды на будущие дни заблокирована!');
      return;
    }
    setWaterMl(newAmountMl);
    saveWaterIntake(selectedDate, newAmountMl, currentUserEmail || undefined);
  };

  const handleUpdateSteps = (newSteps: number) => {
    if (selectedDate > getTodayString()) {
      alert('Запись шагов на будущие дни заблокирована!');
      return;
    }
    setStepsCount(newSteps);
    saveSteps(selectedDate, newSteps, currentUserEmail || undefined);
  };

  const handleAddFavoriteToLog = (fav: FavoriteMeal) => {
    handleSaveMeal({
      date: selectedDate,
      title: fav.title,
      meal_type: fav.meal_type,
      calories: fav.calories,
      proteins_g: fav.proteins_g,
      fats_g: fav.fats_g,
      carbs_g: fav.carbs_g,
      fiber_g: fav.fiber_g || 0,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });
  };

  const handleToggleFavorite = (favData: Omit<FavoriteMeal, 'id'>) => {
    const cleanTitle = (favData.title || '').trim().toLowerCase();
    const existingIndex = favorites.findIndex((f) => (f.title || '').trim().toLowerCase() === cleanTitle);
    let updated: FavoriteMeal[];
    if (existingIndex >= 0) {
      updated = favorites.filter((_, idx) => idx !== existingIndex);
    } else {
      const newFav: FavoriteMeal = {
        ...favData,
        id: `fav_${Date.now()}`,
      };
      updated = [newFav, ...favorites];
    }
    setFavorites(updated);
    saveFavorites(updated, currentUserEmail || undefined);
  };

  const handleSaveNewFavorite = (newFavData: Omit<FavoriteMeal, 'id'>) => {
    const cleanTitle = (newFavData.title || '').trim().toLowerCase();
    const existingIndex = favorites.findIndex((f) => (f.title || '').trim().toLowerCase() === cleanTitle);
    if (existingIndex >= 0) {
      alert(`Блюдо "${newFavData.title}" уже добавлено в список избранных!`);
      return;
    }
    const newFav: FavoriteMeal = {
      ...newFavData,
      id: `fav_${Date.now()}`,
    };
    const updated = [newFav, ...favorites];
    setFavorites(updated);
    saveFavorites(updated, currentUserEmail || undefined);
  };

  const handleDeleteFavorite = (id: string) => {
    const updated = favorites.filter((f) => f.id !== id);
    setFavorites(updated);
    saveFavorites(updated, currentUserEmail || undefined);
  };

  // AI Generation of Workout & KBZhU Plan (Elite Coach Prompting)
  const handleGenerateAiPlan = async (
    userProf?: UserProfile,
    customVenue?: 'home' | 'outdoor' | 'gym',
    customFocus?: string,
  ) => {
    const targetProf = userProf || profile;
    planRequest.current?.abort();
    const controller = new AbortController();
    planRequest.current = controller;
    setPlanError(false);
    setIsGeneratingAiPlan(true);

    try {
      const chosenVenue = customVenue || targetProf.workout_venue || 'gym';
      const chosenFocus =
        customFocus ||
        targetProf.target_muscle_focus ||
        targetProf.workout_plan?.focus ||
        (targetProf.gender === 'female' ? 'Ягодицы и рельеф' : 'Базовая сила и грудь');

      const res = await apiFetch('/api/gemini/generate-workout', {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: targetProf.age,
          gender: targetProf.gender,
          weight_kg: targetProf.weight_kg,
          height_cm: targetProf.height_cm,
          activity_level: targetProf.activity_level,
          goal: targetProf.goal,
          venue: chosenVenue,
          focus: chosenFocus,
          frequency:
            targetProf.workout_plan?.weekly_frequency ||
            (targetProf.activity_level === 'sedentary'
              ? 3
              : targetProf.activity_level === 'light'
                ? 3
                : targetProf.activity_level === 'moderate'
                  ? 4
                  : 5),
        }),
      });

      if (!res.ok) {
        throw new Error('Ошибка генерации ИИ-плана');
      }

      const data = await res.json();

      if (controller.signal.aborted) return;
      if (!data.nutrition || data.workout_plan?.schedule?.length !== 7) throw Error();
      handleSaveProfile({
        ...targetProf,
        workout_venue: chosenVenue,
        target_muscle_focus: chosenFocus,
        target_calories: data.nutrition.target_calories,
        macros: data.nutrition.macros,
        water_ml: data.nutrition.water_ml,
        daily_steps: data.nutrition.daily_steps,
        workout_plan: data.workout_plan,
        updated_at: new Date().toISOString(),
      });
    } catch {
      if (!controller.signal.aborted) setPlanError(true);
    } finally {
      if (planRequest.current === controller) setIsGeneratingAiPlan(false);
    }
  };

  const handleSyncSupabase = async () => {
    setIsSyncingSupabase(true);
    try {
      await handleManualSync();
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  // Bottom Sheet Action Dispatcher
  const handleSelectBottomSheetAction = (key: string) => {
    if (selectedDate > getTodayString()) return;
    if (key === 'manual' || key === 'steps' || key === 'menu') {
      setFromMenu(key !== 'menu');
      setSheet(key);
      return;
    }
    setSheet(null);
    switch (key) {
      case 'water':
        setIsWaterModalOpen(true);
        break;
      case 'camera':
        setFoodScannerModal({ isOpen: true, mode: 'camera' });
        break;
      case 'gallery':
        setFoodScannerModal({ isOpen: true, mode: 'gallery' });
        break;
      case 'recipe':
        setRecipeModal({ isOpen: true, initialTab: 'recipe' });
        break;
      case 'fridge':
        setRecipeModal({ isOpen: true, initialTab: 'fridge' });
        break;
      case 'voice':
        setIsVoiceTextOpen(true);
        break;
      case 'favorites':
        setIsFavoritesModalOpen(true);
        break;
      case 'workout':
        setIsWorkoutModalOpen(true);
        break;
      case 'weight':
        setIsWeightModalOpen(true);
        break;
      default:
        break;
    }
  };

  const calendar = (
    <CalendarBar
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      activeDatesWithData={activeDatesWithData}
    />
  );
  const botLink = (
    <a className="fit-bot" href="https://t.me/fitai_67Bot/fitai" target="_blank" rel="noopener noreferrer">
      Открыть FitAI в Telegram
    </a>
  );
  return (
    <MotionConfig reducedMotion="user">
      <WorkoutProvider
        profile={profile}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onSaveProfile={handleSaveProfile}
        onLogWorkout={handleSaveWorkout}
        onGenerateAiPlan={handleGenerateAiPlan}
        isGeneratingAi={isGeneratingAiPlan}
        currentUserEmail={currentUserEmail || undefined}
      >
        <div className="fitai-frame min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-orange-500 selection:text-white flex flex-col items-center justify-start antialiased transition-colors">
          {/* Container wrapper for PWA / Telegram Mini App mobile viewport */}
          <div className="fitai-scroll w-full min-h-screen relative flex flex-col">
            {temporary && (
              <section role="alert" className="sticky top-0 z-50 p-3 bg-amber-100 text-amber-950 text-sm">
                Не удалось сохранить изменения на устройстве.{' '}
                {endDemo
                  ? 'После закрытия демо они могут пропасть.'
                  : 'Не закрывайте FitAI до синхронизации с облаком.'}
              </section>
            )}
            {planError && (
              <div
                role="alert"
                className="fixed top-12 z-[150] mx-3 p-3 rounded-xl text-sm bg-amber-100 text-amber-950"
              >
                Не удалось составить план. Текущий план сохранён.{' '}
                <button className="font-bold" onClick={() => setPlanError(false)}>
                  Закрыть
                </button>
              </div>
            )}
            {conflict && (
              <section
                role="alert"
                className="sticky top-0 z-50 p-4 bg-amber-100 text-slate-950 text-sm space-y-2"
              >
                <strong>Две версии дневника. Синхронизация приостановлена.</strong>
                <p>Количество записей на устройстве / в облаке (версия {conflict.version})</p>
                <ul>
                  {conflict.differences.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <button className="bg-white rounded-lg p-2" onClick={() => resolve('remote')}>
                    Принять облачную
                  </button>
                  <button className="bg-white rounded-lg p-2" onClick={() => resolve('local')}>
                    Оставить местную
                  </button>
                </div>
              </section>
            )}
            {/* Celebratory Goal Achievement Toast Popup */}
            <AnimatePresence>
              {achievementToast && (
                <motion.div
                  initial={{ opacity: 0, y: -40, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm pointer-events-auto"
                >
                  <div
                    className={`p-3.5 rounded-3xl border shadow-2xl backdrop-blur-xl flex items-start gap-3 ${
                      achievementToast.type === 'water'
                        ? 'bg-gradient-to-r from-blue-600/95 via-sky-600/95 to-cyan-500/95 border-sky-300/50 text-white shadow-sky-500/30'
                        : 'bg-gradient-to-r from-orange-500/95 via-amber-500/95 to-yellow-500/95 border-amber-300/50 text-white shadow-orange-500/30'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 text-xl shadow-inner">
                      {achievementToast.type === 'water' ? (
                        <Droplet size={22} aria-hidden />
                      ) : (
                        <Trophy size={22} aria-hidden />
                      )}
                    </div>
                    <div className="flex-1 pr-1">
                      <h4 className="text-xs font-extrabold tracking-tight leading-snug">
                        {achievementToast.title}
                      </h4>
                      <p className="text-[11px] font-medium text-white/95 mt-0.5 leading-relaxed">
                        {achievementToast.message}
                      </p>
                    </div>
                    <button
                      onClick={() => setAchievementToast(null)}
                      className="w-6 h-6 rounded-full bg-black/15 hover:bg-black/30 text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <Header
              name={profile.name}
              dark={dark}
              onTheme={() => handleSaveProfileField('is_dark_mode', !dark)}
              onNotes={() => {
                setCoachView('notes');
                selectTab('coach');
              }}
              onSyncNow={handleManualSync}
              currentUserEmail={currentUserEmail}
              onLogout={handleLogout}
              onOpenProfile={() => setIsProfileModalOpen(true)}
              onOpenSupabase={() =>
                endDemo ? alert('Для синхронизации войдите в CalZen.') : setIsSupabaseModalOpen(true)
              }
            />

            <main ref={swipe.panel} className="fit-main" data-tab={activeTab}>
              {(activeTab === 'schedule' || preview === 'schedule') && (
                <div className="fit-page" inert={activeTab !== 'schedule'}>
                  {calendar}
                  <Gym
                    uid={currentUserId}
                    date={selectedDate}
                    linked={linkedFeed.linked}
                    refresh={linkedFeed.refresh}
                    choose={(date) => {
                      setSelectedDate(date);
                      selectTab('diary');
                    }}
                    source={
                      !endDemo && (
                        <LinkedWorkouts
                          feed={linkedFeed}
                          choose={(date) => {
                            setSelectedDate(date);
                            selectTab('diary');
                          }}
                        />
                      )
                    }
                  >
                    {!endDemo && (
                      <ImportWorkouts
                        id={currentUserId}
                        workouts={workouts}
                        onImport={(rows) => {
                          const ids = new Set(workouts.map((w) => w.id));
                          const merged = [...rows.filter((w) => !ids.has(w.id)), ...manualWorkouts];
                          setWorkouts(merged);
                          saveWorkoutLogs(merged, currentUserEmail);
                        }}
                      />
                    )}
                    <WorkoutScheduleTab
                      profile={profile}
                      selectedDate={selectedDate}
                      onSelectDate={setSelectedDate}
                      onSaveProfile={handleSaveProfile}
                      onLogWorkout={handleLogWorkoutFromSchedule}
                      onGenerateAiPlan={handleGenerateAiPlan}
                      isGeneratingAi={isGeneratingAiPlan}
                      notes={notes}
                      onSaveNotes={handleSaveNotes}
                      currentUserEmail={currentUserEmail || undefined}
                    />
                  </Gym>
                  {botLink}
                </div>
              )}
              {(activeTab === 'diary' || preview === 'diary') && (
                <div className="fit-page fit-diary space-y-1" inert={activeTab !== 'diary'}>
                  {calendar}
                  <div className="fit-summary">
                    {/* Future Date Lock Banner */}
                    {isFutureDate && (
                      <div className="max-w-md mx-auto my-2 p-3 bg-red-500/10 border border-red-200 rounded-2xl flex items-center justify-between text-xs text-red-700 font-semibold shadow-sm">
                        <span className="flex items-center gap-1.5">
                          <Lock size={16} aria-hidden />
                          <span>Выбран будущий день ({selectedDate}). Запись заблокирована.</span>
                        </span>
                        <button
                          onClick={() => setSelectedDate(getTodayString())}
                          className="bg-red-600 text-white text-[10px] px-2.5 py-1 rounded-xl shadow-sm hover:bg-red-700 transition-colors"
                        >
                          На сегодня
                        </button>
                      </div>
                    )}

                    {/* Main Calorie Balance Ring */}
                    <CalorieWidget
                      targetCalories={baseDayCalories}
                      eatenCalories={eatenCalories}
                      burnedCalories={burnedCalories}
                      stepsBurnedCalories={stepsBurnedCalories}
                      macrosLogged={macrosLogged}
                      macrosTarget={dynamicMacrosTarget}

                      dayName={dayTargetInfo.dayName}
                      dayOffset={dayTargetInfo.offset}
                    />

                    <div className="fit-pair fit-actions">
                      <button
                        className="fit-primary"
                        disabled={isFutureDate}
                        onClick={() => handleSelectBottomSheetAction('camera')}
                      >
                        <Camera size={19} />
                        Фото еды
                      </button>
                      <button disabled={isFutureDate} onClick={() => handleSelectBottomSheetAction('voice')}>
                        <Mic size={19} />
                        Текст и голос
                      </button>
                    </div>
                    <ActivityGrid
                      stepsCount={stepsCount}
                      stepsTarget={profile.daily_steps || profile.steps_target || 10000}
                      onEditSteps={() => openSheet('steps')}
                      waterMl={waterMl}
                      waterTargetMl={profile.water_ml || 2500}
                      onAddWater={handleAddWater}
                      onOpenWaterModal={() => setIsWaterModalOpen(true)}
                      isFutureDate={isFutureDate}
                    />
                  </div>
                  {/* Daily Timeline Activity Feed */}
                  <DailyFeed
                    meals={dailyMeals}
                    workouts={dailyWorkouts}
                    weights={dailyWeights}
                    favorites={favorites}
                    onDeleteMeal={handleDeleteMeal}
                    onUpdateMeal={handleUpdateMeal}
                    onDeleteWorkout={handleDeleteWorkout}
                    onDeleteWeight={handleDeleteWeight}
                    onSaveNewFavorite={handleSaveNewFavorite}
                    onToggleFavorite={handleToggleFavorite}
                    targetCalories={baseDayCalories}
                    targetMacros={dynamicMacrosTarget}
                    selectedDate={selectedDate}
                    onOpenFAB={() => {
                      if (isFutureDate) {
                        alert('Нельзя вносить записи на будущие дни!');
                        return;
                      }
                      openSheet('menu');
                    }}
                    isFutureDate={isFutureDate}
                  />
                  {activeTab === 'diary' && (
                    <>
                      <FastingBanner
                        userEmail={currentUserEmail || undefined}
                        profile={profile}
                        onSaveProfileField={handleSaveProfileField}
                      />
                      {botLink}
                    </>
                  )}
                </div>
              )}
              {Charts ? (
                <Charts
                  active={activeTab === 'stats'}
                  preview={preview === 'stats'}
                  weights={weights}
                  meals={meals}
                  email={currentUserEmail || undefined}
                  onDay={(date) => {
                    setSelectedDate(date);
                    selectTab('diary');
                  }}
                />
              ) : (
                showStats && (
                  <section className="fit-page fit-block" role="status" inert={activeTab !== 'stats'}>
                    <h2 className="fit-title">Прогресс</h2>
                    {chartFailed
                      ? 'Не удалось загрузить графики. Проверьте соединение и откройте их снова.'
                      : 'Загружаем графики…'}
                  </section>
                )
              )}
              <CoachTab
                active={activeTab === 'coach'}
                preview={preview === 'coach'}
                view={coachView}
                onView={setCoachView}
                profile={profile}
                notes={notes}
                onSaveNotes={handleSaveNotes}
              />
            </main>
            <DiaryNav
              dock={swipe.dock}
              stretch={swipe.stretch}
              highlight={swipe.highlight}
              refraction={swipe.refraction}
              lift={swipe.lift}
              tab={activeTab}
              onTab={selectTab}
              onAdd={() => openSheet('menu')}
              future={isFutureDate}
            />
            {/* Release native dialog focus before the next editor mounts. */}
            {(!closeOverlay || sheet) && (
              <BottomSheet
                page={sheet}
                back={fromMenu}
                onClose={() => setSheet(null)}
                onSelectAction={handleSelectBottomSheetAction}
                selectedDate={selectedDate}
                steps={stepsCount}
                onSteps={handleUpdateSteps}
                onMeal={handleSaveMeal}
              />
            )}
            {/* All Interactive Modals */}
            <FoodScannerModal
              key={'scanner-' + String(foodScannerModal.isOpen)}
              isOpen={foodScannerModal.isOpen}
              initialMode={foodScannerModal.mode}
              onClose={() => setFoodScannerModal({ isOpen: false, mode: 'camera' })}
              onSaveMeal={handleSaveMeal}
              selectedDate={selectedDate}
            />

            <RecipeGeneratorModal
              key={'recipe-' + String(recipeModal.isOpen)}
              isOpen={recipeModal.isOpen}
              initialTab={recipeModal.initialTab}
              onClose={() => setRecipeModal({ ...recipeModal, isOpen: false })}
              onSaveMeal={handleSaveMeal}
              onSaveFavorite={handleSaveNewFavorite}
              userGoal={profile.goal}
              selectedDate={selectedDate}
            />

            <VoiceTextModal
              key={String(isVoiceTextOpen)}
              isOpen={isVoiceTextOpen}
              onClose={() => setIsVoiceTextOpen(false)}
              onSaveMeal={handleSaveMeal}
              onSaveWorkout={handleSaveWorkout}
              onSaveWeight={handleSaveWeight}
              selectedDate={selectedDate}
            />

            <WorkoutModal
              isOpen={isWorkoutModalOpen}
              onClose={() => setIsWorkoutModalOpen(false)}
              workoutPlan={profile.workout_plan}
              onRegeneratePlan={handleGenerateAiPlan}
              onLogWorkout={handleSaveWorkout}
              selectedDate={selectedDate}
              isRegenerating={isGeneratingAiPlan}
              profile={profile}
            />

            <FavoritesModal
              key={'favorites-' + String(isFavoritesModalOpen)}
              isOpen={isFavoritesModalOpen}
              onClose={() => setIsFavoritesModalOpen(false)}
              favorites={favorites}
              onAddFavoriteToLog={handleAddFavoriteToLog}
              onSaveNewFavorite={handleSaveNewFavorite}
              onDeleteFavorite={handleDeleteFavorite}
            />

            <WeightModal
              key={String(isWeightModalOpen) + selectedDate}
              selectedDate={selectedDate}
              isOpen={isWeightModalOpen}
              onClose={() => setIsWeightModalOpen(false)}
              currentWeight={profile.weight_kg}
              weightHistory={weights}
              onSaveWeight={handleSaveWeight}
              onDeleteWeight={handleDeleteWeight}
            />

            <WaterModal
              isOpen={isWaterModalOpen}
              onClose={() => setIsWaterModalOpen(false)}
              currentWaterMl={waterMl}
              waterTargetMl={profile.water_ml || 2500}
              onUpdateWater={handleUpdateWater}
            />

            <ProfileModal
              isOpen={isProfileModalOpen}
              onClose={() => setIsProfileModalOpen(false)}
              profile={profile}
              currentUserEmail={currentUserEmail}
              onSaveProfile={handleSaveProfile}
              onGenerateAiPlan={handleGenerateAiPlan}

              onLogout={handleLogout}
              onOpenSupabase={() =>
                endDemo ? alert('Для синхронизации войдите в CalZen.') : setIsSupabaseModalOpen(true)
              }
              onSyncNow={endDemo ? undefined : handleManualSync}
              isGenerating={isGeneratingAiPlan}
            />

            <SupabaseModal
              temporary={temporary}
              isOpen={isSupabaseModalOpen}
              onClose={() => setIsSupabaseModalOpen(false)}
              onSyncNow={handleSyncSupabase}
              isSyncing={isSyncingSupabase}
            />
          </div>
        </div>
      </WorkoutProvider>
    </MotionConfig>
  );
}
