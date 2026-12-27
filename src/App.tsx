import {ManualMeal} from './components/ManualMeal';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Header } from './components/Header';
import { CalendarBar } from './components/CalendarBar';
import { CalorieWidget } from './components/CalorieWidget';
import { ActivityGrid } from './components/ActivityGrid';
import { WeatherWidget } from './components/WeatherWidget';
import { DailyFeed } from './components/DailyFeed';
import { WorkoutScheduleTab } from './components/WorkoutScheduleTab';
import { BottomSheet, CentralFAB } from './components/BottomSheet';

import { LoginScreen } from './components/LoginScreen';
import { FoodScannerModal } from './components/FoodScannerModal';
import { VoiceTextModal } from './components/VoiceTextModal';
import { WorkoutModal } from './components/WorkoutModal';
import { WeightModal } from './components/WeightModal';
import { FavoritesModal } from './components/FavoritesModal';
import { ProfileModal } from './components/ProfileModal';
import { WaterModal } from './components/WaterModal';
import { SupabaseModal } from './components/SupabaseModal';
import { AiCoachModal } from './components/AiCoachModal';
import { RecipeGeneratorModal } from './components/RecipeGeneratorModal';

import {
  UserProfile,
  MealLog,
  WorkoutLog,
  WeightLog,
  FavoriteMeal,
  MacroNutrients,
  NoteItem
} from './types';

import { getTodayString, getDailyTargetForDate } from './lib/storage';
import { DraftConflict, openDiary, Session, useSync, downloadJson } from './lib/diary';
import { ImportWorkouts } from './components/ImportWorkouts';


export default function App() {
  const [session,setSession] = useState<Session|null>();
  const [failure,setFailure] = useState('');
  const [attempt,setAttempt] = useState(0);
  const reload = () => { setSession(undefined); setFailure(''); setAttempt(n=>n+1); };
  useEffect(()=>{
    const controller = new AbortController();
    openDiary(controller.signal).then(result=>{
      if (!controller.signal.aborted) setSession(result);
    }).catch(error=>{
      if (!controller.signal.aborted) setFailure(error instanceof DraftConflict ? error.key : 'error');
    });
    return ()=>controller.abort();
  },[attempt]);
  if (failure) return <div className="p-6 text-center">
    {failure.startsWith('draft:') ? <button onClick={()=>{
      downloadJson(JSON.parse(sessionStorage.getItem(failure)!));
      if(confirm('Проверьте, что копия скачана. Открыть серверную версию вместо черновика?')) {
        sessionStorage.removeItem(failure); reload();
      }
    }}>Версии дневника расходятся. Скачать черновик и открыть серверную копию</button> :
    <button onClick={reload}>Не удалось загрузить дневник. Повторить</button>}
  </div>;
  if (session === undefined) return <p className="text-center p-8">Загрузка дневника…</p>;
  if (!session) return <LoginScreen onLoginSuccess={reload}/>;
  return <DiaryView key={session.id} session={session} onLogout={()=>setSession(null)}/>;
}

function DiaryView({session,onLogout}:{session:Session;onLogout:()=>void}) {
  const currentUserEmail = session.email;
  const [selectedDate, setSelectedDate] = useState(getTodayString);
  const [activeTab, setActiveTab] = useState<'diary' | 'schedule'>('diary');
  const [profile,setProfile] = useState(session.data.profile);
  const [meals,setMeals] = useState(session.data.meals);
  const [workouts,setWorkouts] = useState(session.data.workouts);
  const [weights,setWeights] = useState(session.data.weights);
  const [water,setWater] = useState(session.data.water);
  const [steps,setSteps] = useState(session.data.steps);
  const [favorites,setFavorites] = useState(session.data.favorites);
  const [notes,setNotes] = useState(session.data.notes);
  const waterMl = water[selectedDate] || 0;
  const stepsCount = steps[selectedDate] || 0;
  const data = React.useMemo(()=>({profile,meals,workouts,weights,favorites,notes,water,steps}),
    [profile,meals,workouts,weights,favorites,notes,water,steps]);
  const {status,flush} = useSync(session,data);
  const handleLogout = async () => {
    if (status && !confirm('Есть несохранённые изменения. Выйти?')) return;
    try {
      if (!(await fetch('/api/logout',{method:'POST'})).ok) throw new Error();
      onLogout();
    } catch { alert('Не удалось выйти. Проверьте соединение.'); }
  };

  const [manualOpen,setManualOpen] = useState(false);
  // Modals Visibility
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [foodScannerModal, setFoodScannerModal] = useState<{ isOpen: boolean; mode: 'camera' | 'gallery' }>({
    isOpen: false,
    mode: 'camera'
  });
  const [isVoiceTextOpen, setIsVoiceTextOpen] = useState(false);
  const [isWorkoutModalOpen, setIsWorkoutModalOpen] = useState(false);
  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false);
  const [isWaterModalOpen, setIsWaterModalOpen] = useState(false);
  const [isFavoritesModalOpen, setIsFavoritesModalOpen] = useState(false);
  const [recipeModal, setRecipeModal] = useState<{ isOpen: boolean; initialTab: 'recipe' | 'fridge' }>({
    isOpen: false,
    initialTab: 'recipe'
  });
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [aiCoachModal, setAiCoachModal] = useState<{ isOpen: boolean; tab: 'chat' | 'notes' }>({
    isOpen: false,
    tab: 'chat'
  });

  const handleSaveNotes = (updatedNotes: NoteItem[]) => {
    setNotes(updatedNotes);
  };

  // AI loading flags
  const [isGeneratingAiPlan, setIsGeneratingAiPlan] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);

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

    const colors = type === 'water'
      ? ['#3b82f6', '#60a5fa', '#93c5fd', '#38bdf8', '#0ea5e9', '#ffffff']
      : ['#f97316', '#eab308', '#f59e0b', '#10b981', '#3b82f6', '#ffffff'];

    // Initial center fireworks burst
    confetti({
      particleCount: 85,
      spread: 110,
      origin: { y: 0.55 },
      colors
    });

    // Secondary side cannons burst after 250ms
    setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 65,
        origin: { x: 0.05, y: 0.65 },
        colors
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 65,
        origin: { x: 0.95, y: 0.65 },
        colors
      });
    }, 250);
  };

  // Compare only edits within one calendar day, never a switch of dates.
  const previous = useRef({selectedDate,waterMl,stepsCount});
  useEffect(()=>{
    const prev = previous.current;
    previous.current = {selectedDate,waterMl,stepsCount};
    if (prev.selectedDate !== selectedDate) return;
    if (prev.waterMl < profile.water_ml && waterMl >= profile.water_ml)
      triggerGoalCelebration('water','Дневная цель по воде выполнена!',waterMl+' мл');
    if (prev.stepsCount < profile.daily_steps && stepsCount >= profile.daily_steps)
      triggerGoalCelebration('steps','Цель по шагам достигнута!',stepsCount+' шагов');
  },[selectedDate,waterMl,stepsCount,profile.daily_steps,profile.water_ml]);

  // Dates with logged activity for calendar ribbon indicators
  const activeDatesWithData = new Set<string>([
    ...Object.keys(steps).filter(d=>steps[d]>0),
    ...Object.keys(water).filter(d=>water[d]>0),
    ...meals.map((m) => m.date),
    ...workouts.map((w) => w.date),
    ...weights.map((wt) => wt.date)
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
    profile.macros || { proteins_g: 150, fats_g: 70, carbs_g: 250, fiber_g: 25 }
  );
  const baseDayCalories = dayTargetInfo.targetCalories;
  const baseDayMacros = dayTargetInfo.macros;

  // Additional active workout/steps adjustment
  const extraProteins = Math.round((totalActiveBurned * 0.25) / 4);
  const extraCarbs = Math.round((totalActiveBurned * 0.55) / 4);
  const extraFats = Math.round((totalActiveBurned * 0.20) / 9);

  const dynamicMacrosTarget: MacroNutrients = {
    proteins_g: Math.round(baseDayMacros.proteins_g + extraProteins),
    fats_g: Math.round(baseDayMacros.fats_g + extraFats),
    carbs_g: Math.round(baseDayMacros.carbs_g + extraCarbs),
    fiber_g: baseDayMacros.fiber_g
  };

  const macrosLogged: MacroNutrients = dailyMeals.reduce(
    (acc, m) => ({
      proteins_g: acc.proteins_g + (m.proteins_g || 0),
      fats_g: acc.fats_g + (m.fats_g || 0),
      carbs_g: acc.carbs_g + (m.carbs_g || 0),
      fiber_g: acc.fiber_g + (m.fiber_g || 0)
    }),
    { proteins_g: 0, fats_g: 0, carbs_g: 0, fiber_g: 0 }
  );

  // Handlers with strict Future Date Lock Guard
  const handleSaveMeal = (mealData: Omit<MealLog, 'id'>) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись приёмов пищи на будущие дни заблокирована!');
      return;
    }
    const newMeal: MealLog = {
      ...mealData,
      id: `meal_${Date.now()}`
    };
    setMeals((prev) => [newMeal, ...prev]);
  };

  const handleDeleteMeal = (id: string) => {
    setMeals((prev) => prev.filter((m) => m.id !== id));
  };

  const handleUpdateMeal = (updatedMeal: MealLog) => {
    setMeals((prev) => prev.map((m) => (m.id === updatedMeal.id ? updatedMeal : m)));
  };

  const handleSaveWorkout = (workoutData: Omit<WorkoutLog, 'id'>) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись тренировок на будущие дни заблокирована!');
      return;
    }
    const newWorkout: WorkoutLog = {
      ...workoutData,
      id: `workout_${Date.now()}`
    };
    setWorkouts((prev) => [newWorkout, ...prev]);
  };

  const handleDeleteWorkout = (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSaveProfile = (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
  };

  const handleLogWorkoutFromSchedule = (title: string, calories: number, duration: number) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись тренировок на будущие дни заблокирована!');
      return;
    }
    const newWorkout: WorkoutLog = {
      id: `workout_${Date.now()}`,
      user_id: currentUserEmail || 'default_user',
      date: selectedDate,
      title,
      calories_burned: calories,
      duration_minutes: duration,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    };
    setWorkouts(prev=>[newWorkout,...prev]);
    alert(`✅ Тренировка "${title}" записана в дневник на ${selectedDate}!`);
  };

  const handleSaveWeight = (weightKg: number) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись веса на будущие дни заблокирована!');
      return;
    }
    const newWeight: WeightLog = {
      id: `weight_${Date.now()}`,
      date: selectedDate,
      weight_kg: weightKg,
      logged_at: new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
    };
    setWeights((prev) => [newWeight, ...prev]);
    if (!weights.some(w=>w.date > selectedDate)) setProfile(prev=>({...prev,weight_kg:weightKg}));
  };

  const handleAddWater = (amountMl: number) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись воды на будущие дни заблокирована!');
      return;
    }
    setWater(prev=>({...prev,[selectedDate]:(prev[selectedDate]||0)+amountMl}));
  };

  const handleUpdateWater = (newAmountMl: number) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись воды на будущие дни заблокирована!');
      return;
    }
    setWater(prev=>({...prev,[selectedDate]:newAmountMl}));
  };

  const handleUpdateSteps = (newSteps: number) => {
    if (selectedDate > getTodayString()) {
      alert('🔒 Запись шагов на будущие дни заблокирована!');
      return;
    }
    setSteps(prev=>({...prev,[selectedDate]:newSteps}));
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
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    });
  };

  const handleSaveNewFavorite = (newFavData: Omit<FavoriteMeal, 'id'>) => {
    const newFav: FavoriteMeal = {
      ...newFavData,
      id: `fav_${Date.now()}`
    };
    const updated = [newFav, ...favorites];
    setFavorites(updated);
  };

  const handleDeleteFavorite = (id: string) => {
    const updated = favorites.filter((f) => f.id !== id);
    setFavorites(updated);
  };

  // AI Generation of Workout & KBZhU Plan
  const handleGenerateAiPlan = async (userProf?: UserProfile) => {
    const targetProf = userProf || profile;
    setIsGeneratingAiPlan(true);

    try {
      const res = await fetch('/api/gemini/generate-workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: targetProf.age,
          gender: targetProf.gender,
          weight_kg: targetProf.weight_kg,
          height_cm: targetProf.height_cm,
          activity_level: targetProf.activity_level,
          goal: targetProf.goal,
          frequency: targetProf.workout_plan?.weekly_frequency || 3
        })
      });

      if (!res.ok) {
        throw new Error((await res.json()).error || 'Ошибка генерации ИИ-плана');
      }

      const data = await res.json();

      if (data.nutrition && data.workout_plan) {
        const updatedProf: UserProfile = {
          ...targetProf,
          target_calories: data.nutrition.target_calories || 2400,
          macros: {
            proteins_g: data.nutrition.macros?.proteins_g || 160,
            fats_g: data.nutrition.macros?.fats_g || 80,
            carbs_g: data.nutrition.macros?.carbs_g || 260,
            fiber_g: data.nutrition.macros?.fiber_g || 30
          },
          water_ml: data.nutrition.water_ml || 2500,
          daily_steps: data.nutrition.daily_steps || 8000,
          workout_plan: data.workout_plan
        };
        setProfile(updatedProf);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка генерации ИИ-плана');
    } finally {
      setIsGeneratingAiPlan(false);
    }
  };

  // Supabase Manual Sync
  const handleSyncSupabase = async () => {
    setIsSyncingSupabase(true);
    try {
      const response = await fetch('/api/export/supabase', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:session.id,date:selectedDate,summary:{
          target_calories:baseDayCalories,eaten_calories:eatenCalories,burned_calories:totalActiveBurned,
          water_ml:waterMl,water_target_ml:profile.water_ml,steps_count:stepsCount,steps_target:profile.daily_steps
        },profile})
      });
      const result = await response.json();
      alert(response.ok ? 'Профиль и сводка за выбранный день сохранены.' : result.error);
    } catch {
      alert('Ошибка соединения с сервером.');
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  // Bottom Sheet Action Dispatcher
  const handleSelectBottomSheetAction = (key: string) => {
    switch (key) {
      case 'manual': setManualOpen(true); break;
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

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans selection:bg-orange-500 selection:text-white flex flex-col items-center justify-start antialiased">
      <div className="w-full max-w-xl h-dvh overflow-y-auto bg-slate-50 relative flex flex-col shadow-xl">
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
                  {achievementToast.type === 'water' ? '💧' : '🏆'}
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

        {/* Top Sticky Header */}
        <Header
          currentUserEmail={currentUserEmail}
          onLogout={handleLogout}
          onOpenProfile={() => setIsProfileModalOpen(true)}

          onOpenAiAssistant={(tab) => setAiCoachModal({ isOpen: true, tab: tab || 'chat' })}
        />

        {status && <div role="status" className="fixed top-1 left-1/2 -translate-x-1/2 z-50 text-xs p-2 text-center rounded-xl bg-amber-50 shadow-sm">
          {status} {status !== 'Сохраняем…' && <>
            <button onClick={flush} className="underline">Повторить</button>{' '}
            <button onClick={()=>downloadJson(data)} className="underline">Скачать копию</button>
          </>}
        </div>}
        {/* Calendar Ribbon */}
        <CalendarBar
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          activeDatesWithData={activeDatesWithData}
        />

        {/* Main Navigation Tabs */}
        <div className="w-full max-w-md mx-auto px-2 pt-2 pb-1">
          <div className="bg-slate-200/90 p-1 rounded-2xl flex items-center justify-between gap-1 border border-slate-300/60 shadow-inner">
            <button
              onClick={() => setActiveTab('diary')}
              className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'diary'
                  ? 'bg-white text-slate-900 shadow-md scale-[1.01]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>📊 Дневник питания</span>
            </button>

            <button
              onClick={() => setActiveTab('schedule')}
              className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'schedule'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md scale-[1.01]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-1">
                <span>📅 График тренировок</span>
              </span>
            </button>
          </div>
        </div>

        {/* Dashboard Content */}
        <main className="flex-1 px-2 pt-1 pb-4 space-y-1">
          {activeTab === 'schedule' ? (
            <>
            <ImportWorkouts id={session.id} workouts={workouts} onImport={rows=>{
              setWorkouts(prev=>[...rows.filter(row=>!prev.some(w=>w.id===row.id)),...prev]);
              setSelectedDate(rows[0].date);
            }}/>
            <WorkoutScheduleTab
              profile={profile}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onSaveProfile={handleSaveProfile}
              onLogWorkout={handleLogWorkoutFromSchedule}
              onGenerateAiPlan={handleGenerateAiPlan}
              isGeneratingAi={isGeneratingAiPlan}
            />
            </>
          ) : (
            <>
              {/* Future Date Lock Banner */}
              {isFutureDate && (
                <div className="max-w-md mx-auto my-2 p-3 bg-red-500/10 border border-red-200 rounded-2xl flex items-center justify-between text-xs text-red-700 font-semibold shadow-sm">
                  <span className="flex items-center gap-1.5">
                    <span>🔒</span>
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
                hasWorkoutToday={dailyWorkouts.length > 0}
                dayName={dayTargetInfo.dayName}
                dayOffset={dayTargetInfo.offset}
              />

              {/* 3 Activity Cards Grid (Steps, Water, Workout) */}
              <ActivityGrid key={'activity-'+selectedDate}
                stepsCount={stepsCount}
                stepsTarget={profile.daily_steps || 8000}
                onUpdateSteps={handleUpdateSteps}
                waterMl={waterMl}
                waterTargetMl={profile.water_ml || 2500}
                onAddWater={handleAddWater}
                onOpenWaterModal={() => setIsWaterModalOpen(true)}
                burnedCalories={burnedCalories}
                onOpenWorkoutModal={isFutureDate ? undefined : () => setIsWorkoutModalOpen(true)}
                isFutureDate={isFutureDate}
              />

              {/* Mini Weather Forecast & AI Activity Recommendation Widget */}
              <WeatherWidget
                onOpenWorkoutModal={isFutureDate ? undefined : () => setIsWorkoutModalOpen(true)}
                userGoal={profile.goal}
                profile={profile}
                onSaveProfile={({city})=>setProfile(prev=>({...prev,city}))}
              />

              {/* Daily Timeline Activity Feed */}
              <DailyFeed
                key={selectedDate}
                favorites={favorites}
                meals={dailyMeals}
                workouts={dailyWorkouts}
                weights={dailyWeights}
                onDeleteMeal={handleDeleteMeal}
                onUpdateMeal={handleUpdateMeal}
                onDeleteWorkout={handleDeleteWorkout}
                onSaveNewFavorite={handleSaveNewFavorite}
                targetCalories={baseDayCalories}
                targetMacros={dynamicMacrosTarget}
                selectedDate={selectedDate}
                onOpenFAB={() => {
                  if (isFutureDate) {
                    alert('🔒 Нельзя вносить записи на будущие дни!');
                    return;
                  }
                  setIsBottomSheetOpen(true);
                }}
                isFutureDate={isFutureDate}
              />
            </>
          )}
        </main>

        {/* Floating Action Button (FAB) + */}
        <CentralFAB
          onClick={() => {
            if (isFutureDate) {
              alert('🔒 Нельзя вносить записи на будущие дни!');
              return;
            }
            setIsBottomSheetOpen(true);
          }}
          isFutureDate={isFutureDate}
        />

        {/* Bottom Sheet Modal Menu */}
        <BottomSheet
          isOpen={isBottomSheetOpen}
          onClose={() => setIsBottomSheetOpen(false)}
          onSelectAction={handleSelectBottomSheetAction}
          isFutureDate={isFutureDate}
          selectedDate={selectedDate}
        />

        {manualOpen && <ManualMeal date={selectedDate} onSave={handleSaveMeal} onClose={()=>setManualOpen(false)}/>}
        {foodScannerModal.isOpen && <FoodScannerModal
          isOpen={foodScannerModal.isOpen}
          initialMode={foodScannerModal.mode}
          onClose={() => setFoodScannerModal({ isOpen: false, mode: 'camera' })}
          onSaveMeal={handleSaveMeal}
          selectedDate={selectedDate}
        />}

        {recipeModal.isOpen && <RecipeGeneratorModal
          isOpen={recipeModal.isOpen}
          initialTab={recipeModal.initialTab}
          onClose={() => setRecipeModal({ ...recipeModal, isOpen: false })}
          onSaveMeal={handleSaveMeal}
          onSaveFavorite={handleSaveNewFavorite}
          userGoal={profile.goal}
          selectedDate={selectedDate}
        />}

        {isVoiceTextOpen && <VoiceTextModal
          isOpen={isVoiceTextOpen}
          onClose={() => setIsVoiceTextOpen(false)}
          onSaveMeal={handleSaveMeal}
          onSaveWorkout={handleSaveWorkout}
          onSaveWeight={handleSaveWeight}
          selectedDate={selectedDate}
        />}

        {isWorkoutModalOpen && <WorkoutModal
          isOpen={isWorkoutModalOpen}
          onClose={() => setIsWorkoutModalOpen(false)}
          workoutPlan={profile.workout_plan}
          onRegeneratePlan={()=>handleGenerateAiPlan()}
          onLogWorkout={handleSaveWorkout}
          selectedDate={selectedDate}
          isRegenerating={isGeneratingAiPlan}
          profile={profile}
        />}

        {isFavoritesModalOpen && <FavoritesModal
          isOpen={isFavoritesModalOpen}
          onClose={() => setIsFavoritesModalOpen(false)}
          favorites={favorites}
          onAddFavoriteToLog={handleAddFavoriteToLog}
          onSaveNewFavorite={handleSaveNewFavorite}
          onDeleteFavorite={handleDeleteFavorite}
        />}

        {isWeightModalOpen && <WeightModal
          isOpen={isWeightModalOpen}
          onClose={() => setIsWeightModalOpen(false)}
          currentWeight={profile.weight_kg}
          weightHistory={weights}
          onSaveWeight={handleSaveWeight}
        />}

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
          onBackup={()=>downloadJson(data)}
          onSupabase={()=>{setIsProfileModalOpen(false);setIsSupabaseModalOpen(true);}}
          onSaveProfile={handleSaveProfile}
          onGenerateAiPlan={handleGenerateAiPlan}
          onLogout={handleLogout}
          isGenerating={isGeneratingAiPlan}
        />

        <SupabaseModal
          isOpen={isSupabaseModalOpen}
          onClose={() => setIsSupabaseModalOpen(false)}
          onSyncNow={handleSyncSupabase}
          isSyncing={isSyncingSupabase}
        />

        <AiCoachModal
          isOpen={aiCoachModal.isOpen}
          onClose={() => setAiCoachModal({ ...aiCoachModal, isOpen: false })}
          profile={profile}
          notes={notes}
          onSaveNotes={handleSaveNotes}
          initialTab={aiCoachModal.tab}
        />
      </div>
    </div>
  );
}
