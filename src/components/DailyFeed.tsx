import { apiFetch } from '../lib/supabase';
import React, { useState } from 'react';
import {
  Utensils,
  Dumbbell,
  Trash2,
  Clock,
  Scale,
  Sparkles,
  Plus,
  Lock,
  Info,
  X,
  CheckCircle2,
  Lightbulb,
  AlertCircle,
  RefreshCw,
  Award,
  TrendingUp,
  Star,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MealLog, WorkoutLog, WeightLog, MacroNutrients, FavoriteMeal } from '../types';
import { getFoodThumbnailUrl } from '../lib/foodImage';

interface DayAnalysisResult {
  score: string;
  status_title: string;
  summary: string;
  pros: string[];
  recommendations: string[];
  macro_evaluation: string;
}

interface DailyFeedProps {
  meals: MealLog[];
  workouts: WorkoutLog[];
  weights: WeightLog[];
  favorites?: FavoriteMeal[];
  isLoading?: boolean;
  onDeleteMeal: (id: string) => void;
  onUpdateMeal?: (updatedMeal: MealLog) => void;
  onDeleteWorkout: (id: string) => void;
  onDeleteWeight?: (id: string) => void;
  onOpenFAB: () => void;
  onSaveNewFavorite?: (fav: Omit<FavoriteMeal, 'id'>) => void;
  onToggleFavorite?: (fav: Omit<FavoriteMeal, 'id'>) => void;
  isFutureDate?: boolean;
  targetCalories?: number;
  targetMacros?: MacroNutrients;
  selectedDate?: string;
}

export function formatLoggedAtTime(loggedAt?: string): string {
  if (!loggedAt) {
    return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }
  if (/^\d{2}:\d{2}$/.test(loggedAt)) {
    return loggedAt;
  }
  try {
    const date = new Date(loggedAt);
    if (!isNaN(date.getTime())) {
      return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    }
  } catch (e) {}
  return loggedAt;
}

export const DailyFeed: React.FC<DailyFeedProps> = ({
  meals,
  workouts,
  weights,
  favorites = [],
  isLoading = false,
  onDeleteMeal,
  onUpdateMeal,
  onDeleteWorkout,
  onDeleteWeight,
  onOpenFAB,
  onSaveNewFavorite,
  onToggleFavorite,
  isFutureDate = false,
  targetCalories,
  targetMacros,
  selectedDate,
}) => {
  const [selectedMealModal, setSelectedMealModal] = useState<MealLog | null>(null);
  const [portionCount, setPortionCount] = useState<number>(1);

  // Day Analysis States
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<DayAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);

  const handleAnalyzeDay = async () => {
    if (meals.length === 0) {
      alert('Добавьте хотя бы одну запись приёма пищи за выбранный день для анализа.');
      return;
    }
    setIsAnalyzing(true);
    setAnalysisError(null);
    setShowAnalysisModal(true);

    try {
      const response = await apiFetch('/api/gemini/analyze-day', {
        signal: AbortSignal.timeout(45000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meals: meals.map(({ title, meal_type, calories, proteins_g, fats_g, carbs_g, fiber_g }) => ({
            title,
            meal_type,
            calories,
            proteins_g,
            fats_g,
            carbs_g,
            fiber_g,
          })),
          targetCalories,
          targetMacros,
          date: selectedDate,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Не удалось получить анализ ИИ');
      }

      const data: DayAnalysisResult = await response.json();
      setAnalysisResult(data);
    } catch (err: any) {
      console.error(err);
      setAnalysisError(err.message || 'Ошибка соединения с ИИ-сервером.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getMealTypeName = (type: string) => {
    switch (type) {
      case 'breakfast':
        return 'Завтрак';
      case 'lunch':
        return 'Обед';
      case 'dinner':
        return 'Ужин';
      case 'snack':
      default:
        return 'Перекус';
    }
  };

  const getMealTypeColor = (type: string) => {
    switch (type) {
      case 'breakfast':
        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80';
      case 'lunch':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80';
      case 'dinner':
        return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80';
      case 'snack':
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const hasEntries = meals.length > 0 || workouts.length > 0 || weights.length > 0;

  return (
    <div className="max-w-md mx-auto my-4 px-1 pb-24">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-1.5">
          <span>Лента активности за день</span>
          {isFutureDate && (
            <span className="text-[10px] bg-red-50 dark:bg-red-950/70 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full font-semibold border border-red-200 dark:border-red-900/80 flex items-center gap-1">
              <Lock className="w-3 h-3 text-red-500" />
              <span>Заблокировано</span>
            </span>
          )}
        </h2>
        <span className="text-[11px] text-slate-400 dark:text-slate-400 font-medium">
          Нажмите на блюдо для ИИ-инфо
        </span>
      </div>

      {/* AI Day Analysis Button Banner */}
      {meals.length > 0 && !isFutureDate && (
        <div className="mb-3.5">
          <button
            onClick={handleAnalyzeDay}
            className="w-full p-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs rounded-2xl shadow-md shadow-orange-500/20 active:scale-[0.99] transition-all flex items-center justify-between group border border-orange-300/40"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-amber-100 fill-amber-100 animate-pulse" />
              </div>
              <div className="text-left">
                <span className="block leading-tight text-white text-xs font-black">
                  Проанализировать день с ИИ
                </span>
                <span className="text-[10px] text-amber-100/90 font-medium block mt-0.5">
                  Оценка рациона, КБЖУ и персональные советы
                </span>
              </div>
            </div>
            <span className="bg-white/20 text-white text-[10px] font-extrabold px-3 py-1.5 rounded-xl backdrop-blur-sm group-hover:bg-white group-hover:text-orange-600 transition-colors shrink-0 flex items-center gap-1">
              <span>Анализ</span>
              <Sparkles className="w-3 h-3" />
            </span>
          </button>
        </div>
      )}

      {!hasEntries ? (
        /* Empty State Card */
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm text-center my-2">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400 flex items-center justify-center mx-auto mb-3">
            {isFutureDate ? (
              <Lock className="w-6 h-6 text-slate-400 dark:text-slate-500" />
            ) : (
              <Sparkles className="w-6 h-6 stroke-[1.75]" />
            )}
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {isFutureDate ? 'Запись на будущие дни недоступна' : 'Записей пока нет'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
            {isFutureDate
              ? 'Этот день ещё не наступил. Выберите сегодняшний или прошедший день для ведения дневника.'
              : 'Добавьте ваш первый прием пищи, тренировку или вес с помощью кнопки «+» внизу.'}
          </p>
          {!isFutureDate && (
            <button
              onClick={onOpenFAB}
              className="mt-4 px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-semibold rounded-2xl shadow-md shadow-orange-500/20 inline-flex items-center gap-1.5 hover:opacity-95"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить запись</span>
            </button>
          )}
        </div>
      ) : (
        /* List of Meals and Workouts */
        <div className="space-y-2.5">
          <AnimatePresence initial={false} mode="popLayout">
            {/* Workouts First or Chronological */}
            {workouts.map((workout) => (
              <motion.div
                key={workout.id}
                layout
                initial={{ opacity: 0, y: 15, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, x: -20, transition: { duration: 0.2 } }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {workout.title}
                      </h3>
                      <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-semibold border border-emerald-200 dark:border-emerald-800">
                        Тренировка
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        {workout.logged_at ? formatLoggedAtTime(workout.logged_at) : 'Время неизвестно'}
                      </span>
                      <span>•</span>
                      <span>{workout.duration_minutes} мин</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-2.5 py-1 rounded-xl">
                    {workout.calories_unknown ? 'Расход неизвестен' : '+' + workout.calories_burned + ' ккал'}
                  </span>
                  <button
                    onClick={() => onDeleteWorkout(workout.id)}
                    className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}

            {/* Loading Skeleton Cards */}
            {isLoading && (
              <div className="space-y-2.5 my-2">
                {[1, 2].map((i) => (
                  <div
                    key={`skel_${i}`}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between animate-pulse"
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div className="w-11 h-11 rounded-2xl bg-slate-200 dark:bg-slate-800 flex-shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-lg w-1/2" />
                        <div className="h-2.5 bg-slate-100 dark:bg-slate-800/60 rounded-md w-3/4" />
                      </div>
                      <div className="w-16 h-7 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Meals */}
            {meals.map((meal) => {
              const isFav = (favorites || []).some(
                (f) => f.title.trim().toLowerCase() === meal.title.trim().toLowerCase(),
              );

              return (
                <motion.div
                  key={meal.id}
                  layout
                  initial={{ opacity: 0, y: 22, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  exit={{ opacity: 0, scale: 0.9, x: 20, transition: { duration: 0.2 } }}
                  transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                  onClick={() => {
                    setSelectedMealModal(meal);
                    setPortionCount(meal.portion || 1);
                  }}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between hover:border-orange-300 dark:hover:border-orange-700 hover:shadow-md transition-all cursor-pointer group relative"
                >
                  <div className="flex items-center gap-3">
                    {(() => {
                      const thumbnailUrl = getFoodThumbnailUrl(meal.title, meal.meal_type, meal.photo_url);
                      return (
                        <div className="relative">
                          <img
                            src={thumbnailUrl}
                            alt={meal.title}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-2xl object-cover flex-shrink-0 border border-slate-100 dark:border-slate-800 group-hover:scale-105 transition-transform shadow-xs"
                          />
                        </div>
                      );
                    })()}

                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                          {meal.title}
                          {meal.portion && meal.portion !== 1 ? ` (${meal.portion} порц.)` : ''}
                        </h3>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold border ${getMealTypeColor(
                            meal.meal_type,
                          )}`}
                        >
                          {getMealTypeName(meal.meal_type)}
                        </span>
                      </div>

                      {/* BZhUK Badges & Time */}
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-1 flex-wrap">
                        <span className="flex items-center gap-0.5 text-slate-400 dark:text-slate-500">
                          <Clock className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                          <span>{formatLoggedAtTime(meal.logged_at)}</span>
                        </span>
                        <span>•</span>
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">
                          Б {Math.round(meal.proteins_g)}г
                        </span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          Ж {Math.round(meal.fats_g)}г
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          У {Math.round(meal.carbs_g)}г
                        </span>
                        {meal.fiber_g > 0 && (
                          <span className="text-teal-600 dark:text-teal-400 font-semibold">
                            Кл {Math.round(meal.fiber_g)}г
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 px-2.5 py-1 rounded-xl">
                      {meal.calories} ккал
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const mealData: Omit<FavoriteMeal, 'id'> = {
                          title: meal.title,
                          calories: meal.calories,
                          proteins_g: meal.proteins_g,
                          fats_g: meal.fats_g,
                          carbs_g: meal.carbs_g,
                          fiber_g: meal.fiber_g || 0,
                          meal_type: meal.meal_type,
                          icon:
                            meal.meal_type === 'breakfast'
                              ? '🥣'
                              : meal.meal_type === 'lunch'
                                ? '🍗'
                                : meal.meal_type === 'dinner'
                                  ? '🥗'
                                  : '🧀',
                        };
                        if (onToggleFavorite) {
                          onToggleFavorite(mealData);
                        } else if (!isFav && onSaveNewFavorite) {
                          onSaveNewFavorite(mealData);
                        }
                      }}
                      className={`p-2 sm:p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl transition-all touch-manipulation active:scale-110 ${
                        isFav
                          ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 shadow-sm scale-105'
                          : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-transparent'
                      }`}
                      title={isFav ? 'Удалить из избранного' : 'Добавить в избранное'}
                    >
                      <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMeal(meal.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                      title="Удалить"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}

            {/* Weight entries if any */}
            {weights.map((weight) => (
              <motion.div
                key={weight.id}
                layout
                initial={{ opacity: 0, y: 15, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, x: -20, transition: { duration: 0.2 } }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between hover:border-indigo-200 dark:hover:border-indigo-800/80 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center flex-shrink-0">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Замер веса</h3>
                      <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full font-semibold border border-indigo-200 dark:border-indigo-800/80">
                        Взвешивание
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        {formatLoggedAtTime(weight.logged_at)}
                      </span>
                      <span>•</span>
                      <span>{weight.date}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-100 dark:border-indigo-800/80 px-3 py-1 rounded-xl">
                    {weight.weight_kg} кг
                  </span>
                  {onDeleteWeight && (
                    <button
                      type="button"
                      onClick={() => onDeleteWeight(weight.id)}
                      className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                      title="Удалить замер веса"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Meal Details & AI Analysis Modal */}
      {selectedMealModal &&
        (() => {
          const basePortion =
            selectedMealModal.portion &&
            !isNaN(Number(selectedMealModal.portion)) &&
            Number(selectedMealModal.portion) > 0
              ? Number(selectedMealModal.portion)
              : 1;
          const validPortionCount = !isNaN(portionCount) && portionCount > 0 ? portionCount : 1;
          const portionRatio = validPortionCount / basePortion;

          const rawCals = Number(selectedMealModal.calories);
          const scaledCals = isNaN(rawCals) ? 0 : Math.round(rawCals * portionRatio);

          const rawP = Number(selectedMealModal.proteins_g);
          const scaledProteins = isNaN(rawP) ? 0 : Math.round(rawP * portionRatio * 10) / 10;

          const rawF = Number(selectedMealModal.fats_g);
          const scaledFats = isNaN(rawF) ? 0 : Math.round(rawF * portionRatio * 10) / 10;

          const rawC = Number(selectedMealModal.carbs_g);
          const scaledCarbs = isNaN(rawC) ? 0 : Math.round(rawC * portionRatio * 10) / 10;

          const rawFib = Number(selectedMealModal.fiber_g || 0);
          const scaledFiber = isNaN(rawFib) ? 0 : Math.round(rawFib * portionRatio * 10) / 10;

          const healthScore =
            selectedMealModal.health_score ||
            (() => {
              const titleLower = (selectedMealModal.title || '').toLowerCase();
              const junkKeywords = [
                'попкорн',
                'popcorn',
                'чипс',
                'chips',
                'кола',
                'cola',
                'газировк',
                'сникерс',
                'мармелад',
                'конфет',
                'candy',
                'торт',
                'пирожн',
                'фастфуд',
                'бургер',
                'фри',
                'картофель фри',
                'пончик',
                'donut',
                'сладк',
                'карамел',
                'caramel',
                'майонез',
                'доширак',
                'энергетик',
                'наггетсы',
                'читос',
                'лайс',
                'начос',
                'пепси',
                'печенье',
              ];
              if (junkKeywords.some((kw) => titleLower.includes(kw))) {
                return titleLower.includes('карамел') || titleLower.includes('сладк') ? 2 : 3;
              }
              let s = 6;
              const healthyKeywords = [
                'творог',
                'яйц',
                'грудка',
                'лосось',
                'рыб',
                'овощ',
                'салат',
                'гречка',
                'овсянк',
                'авокадо',
                'киноа',
                'ягод',
              ];
              if (healthyKeywords.some((kw) => titleLower.includes(kw))) s += 2;
              if ((Number(selectedMealModal.proteins_g) || 0) >= 18) s += 1;
              if ((Number(selectedMealModal.fiber_g) || 0) >= 4) s += 1;
              if ((Number(selectedMealModal.fats_g) || 0) > 35) s -= 1.5;
              return Math.max(1, Math.min(10, Math.round(s)));
            })();

          const isSelectedMealFav = (favorites || []).some(
            (f) => f.title.trim().toLowerCase() === selectedMealModal.title.trim().toLowerCase(),
          );

          const handleToggleModalFav = () => {
            const favData: Omit<FavoriteMeal, 'id'> = {
              title: selectedMealModal.title,
              calories: selectedMealModal.calories,
              proteins_g: selectedMealModal.proteins_g,
              fats_g: selectedMealModal.fats_g,
              carbs_g: selectedMealModal.carbs_g,
              fiber_g: selectedMealModal.fiber_g || 0,
              meal_type: selectedMealModal.meal_type,
              icon:
                selectedMealModal.meal_type === 'breakfast'
                  ? '🥣'
                  : selectedMealModal.meal_type === 'lunch'
                    ? '🍗'
                    : selectedMealModal.meal_type === 'dinner'
                      ? '🥗'
                      : '🧀',
            };

            if (onToggleFavorite) {
              onToggleFavorite(favData);
            } else if (onSaveNewFavorite) {
              onSaveNewFavorite(favData);
            }
          };

          return (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
              <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-4">
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400 flex items-center justify-center">
                      <Utensils className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Детали блюда и ИИ-Анализ
                      </h3>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Добавлено в {selectedMealModal.logged_at || '12:00'} •{' '}
                        {getMealTypeName(selectedMealModal.meal_type)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(onToggleFavorite || onSaveNewFavorite) && (
                      <button
                        type="button"
                        onClick={handleToggleModalFav}
                        title={isSelectedMealFav ? 'Удалить из избранного' : 'Добавить в избранное'}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all duration-300 ease-in-out hover:brightness-110 active:scale-[0.97] ${
                          isSelectedMealFav
                            ? 'bg-orange-600 border border-orange-500 text-white shadow-md shadow-orange-600/30'
                            : 'bg-orange-500/10 dark:bg-orange-500/15 hover:bg-orange-500/20 border border-amber-500 text-amber-500 dark:text-amber-400'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 transition-transform duration-300 ${
                            isSelectedMealFav
                              ? 'fill-yellow-400 text-yellow-400 scale-110'
                              : 'text-amber-500 dark:text-amber-400'
                          }`}
                        />
                        <span className="text-[11px] select-none">
                          {isSelectedMealFav ? 'В избранном' : 'В избранное'}
                        </span>
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedMealModal(null)}
                      className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* AI Health Score Card ("Оценка полезности") */}
                <div className="bg-gradient-to-r from-red-500/10 via-amber-500/15 to-emerald-500/15 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500 fill-amber-400" />
                      <span className="text-xs font-black text-slate-900 dark:text-slate-100 tracking-tight">
                        Оценка полезности
                      </span>
                    </div>
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-2xl font-black text-slate-900 dark:text-slate-100 leading-none">
                        {healthScore}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400"> / 10</span>
                    </div>
                  </div>

                  {/* Visual Color Gauge Bar (Red -> Yellow -> Green) with Knob */}
                  <div className="relative w-full h-3 rounded-full bg-slate-200/80 dark:bg-slate-800 shadow-inner overflow-visible">
                    <div className="h-full w-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500" />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-slate-800 transition-all duration-300"
                      style={{ left: `${Math.min(95, Math.max(5, (healthScore / 10) * 100))}%` }}
                    />
                  </div>
                </div>

                {/* Attached Photo or Generated Illustration */}
                {(() => {
                  const imgUrl = getFoodThumbnailUrl(
                    selectedMealModal.title,
                    selectedMealModal.meal_type,
                    selectedMealModal.photo_url,
                  );
                  return (
                    <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
                      <img
                        src={imgUrl}
                        alt={selectedMealModal.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 bg-slate-900/70 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400 fill-amber-400" />
                        <span>ИИ-Иллюстрация блюда</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Title, Meal Type & Portion Controller (- 1 +) */}
                <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/80 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                      {selectedMealModal.title}
                    </h2>
                    <span
                      className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-bold border mt-1 ${getMealTypeColor(
                        selectedMealModal.meal_type,
                      )}`}
                    >
                      {getMealTypeName(selectedMealModal.meal_type)}
                    </span>
                  </div>

                  {/* Portion Counter (- 1 +) */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-2xl p-1 shadow-sm flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(0.25, Math.round((portionCount - 0.25) * 100) / 100);
                        setPortionCount(next);
                      }}
                      disabled={portionCount <= 0.25}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 font-extrabold flex items-center justify-center disabled:opacity-30 transition-all text-base"
                      title="Уменьшить порцию (шаг 0.25)"
                    >
                      −
                    </button>

                    <div className="px-2 text-center min-w-[36px]">
                      <span className="text-sm font-black text-slate-900 dark:text-slate-100 block leading-none">
                        {portionCount}
                      </span>
                      <span className="text-[8px] font-bold text-slate-400 block uppercase mt-0.5">
                        порц.
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.round((portionCount + 0.25) * 100) / 100;
                        setPortionCount(next);
                      }}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 font-extrabold flex items-center justify-center transition-all text-base"
                      title="Увеличить порцию (шаг 0.25)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* BZhUK Macro Breakdown Cards */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Распределение БЖУК {portionCount !== 1 ? `(${portionCount} порц.)` : ''}
                    </h4>
                    <span className="text-xs font-black text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60 px-2 py-0.5 rounded-lg border border-orange-100 dark:border-orange-900/60">
                      {scaledCals} ккал
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 bg-blue-50/80 dark:bg-blue-950/40 rounded-2xl border border-blue-100 dark:border-blue-900/50">
                      <span className="text-[10px] font-bold text-blue-500 dark:text-blue-400 block">
                        Белки
                      </span>
                      <span className="text-sm font-black text-blue-700 dark:text-blue-300 block mt-0.5">
                        {Math.round(scaledProteins)}г
                      </span>
                      <span className="text-[9px] text-blue-400 dark:text-blue-400/80 font-semibold block mt-0.5">
                        {Math.round(scaledProteins * 4)} ккал
                      </span>
                    </div>

                    <div className="p-2.5 bg-amber-50/80 dark:bg-amber-950/40 rounded-2xl border border-amber-100 dark:border-amber-900/50">
                      <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400 block">
                        Жиры
                      </span>
                      <span className="text-sm font-black text-amber-700 dark:text-amber-300 block mt-0.5">
                        {Math.round(scaledFats)}г
                      </span>
                      <span className="text-[9px] text-amber-400 dark:text-amber-400/80 font-semibold block mt-0.5">
                        {Math.round(scaledFats * 9)} ккал
                      </span>
                    </div>

                    <div className="p-2.5 bg-emerald-50/80 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50">
                      <span className="text-[10px] font-bold text-emerald-500 dark:text-emerald-400 block">
                        Углеводы
                      </span>
                      <span className="text-sm font-black text-emerald-700 dark:text-emerald-300 block mt-0.5">
                        {Math.round(scaledCarbs)}г
                      </span>
                      <span className="text-[9px] text-emerald-400 dark:text-emerald-400/80 font-semibold block mt-0.5">
                        {Math.round(scaledCarbs * 4)} ккал
                      </span>
                    </div>

                    <div className="p-2.5 bg-teal-50/80 dark:bg-teal-950/40 rounded-2xl border border-teal-100 dark:border-teal-900/50">
                      <span className="text-[10px] font-bold text-teal-500 dark:text-teal-400 block">
                        Клетчатка
                      </span>
                      <span className="text-sm font-black text-teal-700 dark:text-teal-300 block mt-0.5">
                        {Math.round(scaledFiber)}г
                      </span>
                      <span className="text-[9px] text-teal-400 dark:text-teal-400/80 font-semibold block mt-0.5">
                        Пищ. вола
                      </span>
                    </div>
                  </div>
                </div>

                {/* AI Comments and Calculation Analysis */}
                <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-amber-100/50 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-slate-900 p-4 rounded-2xl border border-orange-200/80 dark:border-amber-900/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-950 dark:text-orange-200">
                      <Sparkles className="w-4 h-4 text-orange-500 fill-orange-400" />
                      <span>ИИ-Комментарий & Рекомендация</span>
                    </div>
                    {selectedMealModal.confidence && (
                      <span className="text-[9px] font-bold bg-orange-200 dark:bg-orange-900/80 text-orange-900 dark:text-orange-200 px-2 py-0.5 rounded-full">
                        Точность {Math.round(selectedMealModal.confidence * 100)}%
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium bg-white/80 dark:bg-slate-900/90 backdrop-blur-sm p-3 rounded-xl border border-orange-100 dark:border-amber-900/50">
                    {selectedMealModal.ai_comment ? (
                      <p>💡 {selectedMealModal.ai_comment}</p>
                    ) : (
                      <p>
                        💡 Блюдо «<strong>{selectedMealModal.title}</strong>» рассчитано и внесено в дневник.
                        {selectedMealModal.proteins_g > 20
                          ? ' Отличный высокобелковый прием пищи, который обеспечивает долгое чувство сытости и восстанавливает мышцы!'
                          : ' Сбалансированный прием пищи для поддержания дневной нормы энергии.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Save Portion Button if changed */}
                {portionCount !== (selectedMealModal.portion || 1) && onUpdateMeal && (
                  <button
                    type="button"
                    onClick={() => {
                      const updatedMeal: MealLog = {
                        ...selectedMealModal,
                        portion: portionCount,
                        calories: scaledCals,
                        proteins_g: scaledProteins,
                        fats_g: scaledFats,
                        carbs_g: scaledCarbs,
                        fiber_g: scaledFiber,
                      };
                      onUpdateMeal(updatedMeal);
                      setSelectedMealModal(updatedMeal);
                    }}
                    className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 active:scale-[0.99] text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Сохранить порцию ({portionCount} порц. = {scaledCals} ккал)
                    </span>
                  </button>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteMeal(selectedMealModal.id);
                      setSelectedMealModal(null);
                    }}
                    className="py-2.5 px-4 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-red-200 dark:border-red-900/60 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Удалить</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMealModal(null)}
                    className="flex-1 py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow-md border border-slate-700/50 transition-colors"
                  >
                    Закрыть
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* AI Day Analysis Modal */}
      {showAnalysisModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4 fill-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    ИИ-Анализ рациона за день
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {selectedDate || 'За сегодня'} • {meals.length} приемов пищи
                  </p>
                </div>
              </div>
              <button
                aria-label="Закрыть анализ дня"
                onClick={() => setShowAnalysisModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Loading State */}
            {isAnalyzing && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400 flex items-center justify-center mx-auto animate-bounce border border-orange-200 dark:border-orange-800">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                </div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  ИИ анализирует ваш рацион...
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  Оцениваем суммарную калорийность, баланс белков, жиров, углеводов и клетчатки, а также
                  подбираем рекомендации.
                </p>
              </div>
            )}

            {/* Error State */}
            {!isAnalyzing && analysisError && (
              <div className="bg-red-50 dark:bg-red-950/60 p-4 rounded-2xl border border-red-200 dark:border-red-800/80 text-center space-y-2">
                <AlertCircle className="w-6 h-6 text-red-500 mx-auto" />
                <h4 className="text-xs font-bold text-red-800 dark:text-red-200">Ошибка анализа</h4>
                <p className="text-xs text-red-600 dark:text-red-300">{analysisError}</p>
                <button
                  onClick={handleAnalyzeDay}
                  className="mt-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors"
                >
                  Попробовать снова
                </button>
              </div>
            )}

            {/* Analysis Result */}
            {!isAnalyzing && analysisResult && (
              <div className="space-y-3.5">
                {/* Score & Status Banner */}
                <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-slate-900 p-4 rounded-2xl border border-orange-200 dark:border-amber-900/60 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider block">
                      Оценка дня
                    </span>
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100 leading-tight mt-0.5">
                      {analysisResult.status_title}
                    </h3>
                  </div>
                  <div className="bg-white dark:bg-slate-900 px-3.5 py-2 rounded-2xl border border-orange-200 dark:border-amber-900/60 text-center shadow-sm">
                    <span className="text-lg font-black text-orange-600 dark:text-orange-400 block leading-none">
                      {analysisResult.score}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500">Балл ИИ</span>
                  </div>
                </div>

                {/* Summary Card */}
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/60">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                    <span>📊</span>
                    <span>Общий разбор рациона</span>
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                    {analysisResult.summary}
                  </p>
                </div>

                {/* Pros list */}
                {analysisResult.pros && analysisResult.pros.length > 0 && (
                  <div className="bg-emerald-50/80 dark:bg-emerald-950/40 p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 space-y-1.5">
                    <h4 className="text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Плюсы вашего рациона</span>
                    </h4>
                    <ul className="space-y-1">
                      {analysisResult.pros.map((pro, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-emerald-900 dark:text-emerald-300 flex items-start gap-1.5 font-medium"
                        >
                          <span className="text-emerald-500 dark:text-emerald-400 font-bold">•</span>
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Recommendations list */}
                {analysisResult.recommendations && analysisResult.recommendations.length > 0 && (
                  <div className="bg-amber-50/80 dark:bg-amber-950/40 p-3.5 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 space-y-1.5">
                    <h4 className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Рекомендации и советы</span>
                    </h4>
                    <ul className="space-y-1">
                      {analysisResult.recommendations.map((rec, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-amber-900 dark:text-amber-300 flex items-start gap-1.5 font-medium"
                        >
                          <span className="text-amber-500 dark:text-amber-400 font-bold">•</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Macro Evaluation */}
                {analysisResult.macro_evaluation && (
                  <div className="bg-blue-50/80 dark:bg-blue-950/40 p-3.5 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
                    <h4 className="text-xs font-bold text-blue-950 dark:text-blue-200 mb-1 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>Баланс КБЖУК</span>
                    </h4>
                    <p className="text-xs text-blue-900 dark:text-blue-300 leading-relaxed font-medium">
                      {analysisResult.macro_evaluation}
                    </p>
                  </div>
                )}

                {/* Close Button */}
                <button
                  onClick={() => setShowAnalysisModal(false)}
                  className="w-full py-3 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs rounded-xl shadow-md border border-slate-700/50 transition-colors"
                >
                  Понятно, спасибо!
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
