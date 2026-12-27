import React, { useState } from 'react';
import { Utensils, Dumbbell, Trash2, Clock, Scale, Sparkles, Plus, Lock, Info, X, CheckCircle2, Lightbulb, AlertCircle, RefreshCw, Award, TrendingUp, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MealLog, WorkoutLog, WeightLog, MacroNutrients, FavoriteMeal } from '../types';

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
  onDeleteMeal: (id: string) => void;
  onUpdateMeal?: (updatedMeal: MealLog) => void;
  onDeleteWorkout: (id: string) => void;
  onOpenFAB: () => void;
  onSaveNewFavorite?: (fav: Omit<FavoriteMeal, 'id'>) => void;
  isFutureDate?: boolean;
  targetCalories?: number;
  targetMacros?: MacroNutrients;
  selectedDate?: string;
}

export const DailyFeed: React.FC<DailyFeedProps> = ({
  meals,
  workouts,
  weights,
  favorites = [],
  onDeleteMeal,
  onUpdateMeal,
  onDeleteWorkout,
  onOpenFAB,
  onSaveNewFavorite,
  isFutureDate = false,
  targetCalories,
  targetMacros,
  selectedDate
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
      alert('Добавьте хотя бы одну запись приема пищи за сегодня для анализа.');
      return;
    }
    setAnalysisResult(null);
    setIsAnalyzing(true);
    setAnalysisError(null);
    setShowAnalysisModal(true);

    try {
      const response = await fetch('/api/gemini/analyze-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meals: meals.map(({photo_url,...fields})=>fields),
          targetCalories,
          targetMacros,
          date: selectedDate
        })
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
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'lunch':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'dinner':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'snack':
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const hasEntries = meals.length > 0 || workouts.length > 0 || weights.length > 0;

  return (
    <div className="max-w-md mx-auto my-4 px-1 pb-4">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
          <span>Лента активности за день</span>
          {isFutureDate && (
            <span className="text-[10px] bg-red-50 text-red-600 px-2 py-0.5 rounded-full font-semibold border border-red-200 flex items-center gap-1">
              <Lock className="w-3 h-3 text-red-500" />
              <span>Заблокировано</span>
            </span>
          )}
        </h2>
        {meals.length>0 && <span className="text-[11px] text-slate-500">Нажмите на блюдо</span>}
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
                <span className="block leading-tight text-white text-xs font-black">Проанализировать день с ИИ</span>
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
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm text-center my-2">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center mx-auto mb-3">
            {isFutureDate ? <Lock className="w-6 h-6 text-slate-400" /> : <Sparkles className="w-6 h-6 stroke-[1.75]" />}
          </div>
          <h3 className="text-sm font-bold text-slate-800">
            {isFutureDate ? 'Запись на будущие дни недоступна' : 'Записей пока нет'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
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
                className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-sm flex items-center justify-between hover:border-emerald-200 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <h3 className="text-xs font-bold text-slate-800 break-all">{workout.title}</h3>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
                        Тренировка
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium mt-0.5">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-300" />
                        {workout.logged_at || (workout.id.startsWith('ag:') ? 'Antigravity.me' : '—')}
                      </span>
                      <span>•</span>
                      <span>{workout.duration_minutes || '—'} мин</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-xl">
                    {workout.calories_unknown ? 'ккал не указаны' : '+'+workout.calories_burned+' ккал'}
                  </span>
                  <button
                    onClick={() => onDeleteWorkout(workout.id)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}

            {/* Meals */}
            {meals.map((meal) => {
              const isFav = (favorites || []).some(
                (f) => f.title.trim().toLowerCase() === meal.title.trim().toLowerCase()
              );

              return (
                <motion.div
                  key={meal.id}
                  layout
                  initial={{ opacity: 0, y: 15, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, x: 20, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  onClick={() => {
                    setSelectedMealModal(meal);
                    setPortionCount(meal.portion || 1);
                  }}
                  className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-sm flex items-center justify-between hover:border-orange-300 hover:shadow-md transition-all cursor-pointer group relative"
                >
                  <div className="flex items-center gap-3">
                    {meal.photo_url ? (
                      <div className="relative">
                        <img
                          src={meal.photo_url}
                          alt={meal.title}
                          className="w-11 h-11 rounded-2xl object-cover flex-shrink-0 border border-slate-100 group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute -bottom-1 -right-1 bg-orange-500 text-white p-0.5 rounded-full text-[8px]" title="ИИ-фото">
                          📸
                        </span>
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center flex-shrink-0 group-hover:bg-orange-100 transition-colors">
                        <Utensils className="w-5 h-5" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs font-bold text-slate-800 group-hover:text-orange-600 transition-colors">
                          {meal.title}
                          {meal.portion && meal.portion !== 1 ? ` (${meal.portion} порц.)` : ''}
                        </h3>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold border ${getMealTypeColor(
                            meal.meal_type
                          )}`}
                        >
                          {getMealTypeName(meal.meal_type)}
                        </span>
                      </div>

                      {/* BZhUK Badges */}
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium mt-1">
                        <span className="text-blue-600 font-semibold">Б {Math.round(meal.proteins_g)}г</span>
                        <span className="text-amber-600 font-semibold">Ж {Math.round(meal.fats_g)}г</span>
                        <span className="text-emerald-600 font-semibold">У {Math.round(meal.carbs_g)}г</span>
                        {meal.fiber_g > 0 && <span className="text-teal-600 font-semibold">Кл {Math.round(meal.fiber_g)}г</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-900 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-xl">
                      {meal.calories} ккал
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isFav && onSaveNewFavorite) {
                          onSaveNewFavorite({
                            title: meal.title,
                            calories: meal.calories,
                            proteins_g: meal.proteins_g,
                            fats_g: meal.fats_g,
                            carbs_g: meal.carbs_g,
                            fiber_g: meal.fiber_g || 0,
                            meal_type: meal.meal_type,
                            icon: meal.meal_type === 'breakfast' ? '🥣' : meal.meal_type === 'lunch' ? '🍗' : meal.meal_type === 'dinner' ? '🥗' : '🧀'
                          });
                        }
                      }}
                      className={`p-1.5 rounded-xl transition-all ${
                        isFav
                          ? 'text-amber-400 bg-amber-50 border border-amber-200/80'
                          : 'text-slate-300 hover:text-amber-500 hover:bg-amber-50'
                      }`}
                      title={isFav ? 'Уже в избранном' : 'Добавить в избранное'}
                    >
                      <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMeal(meal.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors"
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
                exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-sm flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-800">Замер веса</h3>
                    <p className="text-[11px] text-slate-400 font-medium">{weight.date}</p>
                  </div>
                </div>

                <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-xl">
                  {weight.weight_kg} кг
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Meal Details & AI Analysis Modal */}
      {selectedMealModal && (() => {
        const basePortion = selectedMealModal.portion || 1;
        const portionRatio = portionCount / basePortion;
        const scaledCals = Math.round(selectedMealModal.calories * portionRatio);
        const scaledProteins = Math.round(selectedMealModal.proteins_g * portionRatio * 10) / 10;
        const scaledFats = Math.round(selectedMealModal.fats_g * portionRatio * 10) / 10;
        const scaledCarbs = Math.round(selectedMealModal.carbs_g * portionRatio * 10) / 10;
        const scaledFiber = Math.round((selectedMealModal.fiber_g || 0) * portionRatio * 10) / 10;

        const healthScore = selectedMealModal.health_score || (() => {
          const titleLower = (selectedMealModal.title || '').toLowerCase();
          const junkKeywords = [
            'попкорн', 'popcorn', 'чипс', 'chips', 'кола', 'cola', 'газировк', 'сникерс',
            'мармелад', 'конфет', 'candy', 'торт', 'пирожн', 'фастфуд', 'бургер', 'фри',
            'картофель фри', 'пончик', 'donut', 'сладк', 'карамел', 'caramel', 'майонез',
            'доширак', 'энергетик', 'наггетсы', 'читос', 'лайс', 'начос', 'пепси', 'печенье'
          ];
          if (junkKeywords.some(kw => titleLower.includes(kw))) {
            return titleLower.includes('карамел') || titleLower.includes('сладк') ? 2 : 3;
          }
          let s = 6;
          const healthyKeywords = ['творог', 'яйц', 'грудка', 'лосось', 'рыб', 'овощ', 'салат', 'гречка', 'овсянк', 'авокадо', 'киноа', 'ягод'];
          if (healthyKeywords.some(kw => titleLower.includes(kw))) s += 2;
          if (selectedMealModal.proteins_g >= 18) s += 1;
          if ((selectedMealModal.fiber_g || 0) >= 4) s += 1;
          if (selectedMealModal.fats_g > 35) s -= 1.5;
          return Math.max(1, Math.min(10, Math.round(s)));
        })();

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4">
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Детали блюда и ИИ-Анализ</h3>
                    <p className="text-[10px] text-slate-500">
                      Добавлено в {selectedMealModal.logged_at || '12:00'} • {getMealTypeName(selectedMealModal.meal_type)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {onSaveNewFavorite && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveNewFavorite({
                          title: selectedMealModal.title,
                          calories: selectedMealModal.calories,
                          proteins_g: selectedMealModal.proteins_g,
                          fats_g: selectedMealModal.fats_g,
                          carbs_g: selectedMealModal.carbs_g,
                          fiber_g: selectedMealModal.fiber_g || 0,
                          meal_type: selectedMealModal.meal_type,
                          icon: '🥣'
                        });
                        alert(`⭐ "${selectedMealModal.title}" сохранено в Избранное!`);
                      }}
                      title="Добавить блюдо в избранное"
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl flex items-center gap-1 transition-colors"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-600" />
                      <span className="text-[11px]">В избранное</span>
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedMealModal(null)}
                    className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* AI Health Score Card ("Оценка полезности") */}
              <div className="bg-gradient-to-r from-red-500/10 via-amber-500/15 to-emerald-500/15 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500 fill-amber-400" />
                    <span className="text-xs font-black text-slate-900 tracking-tight">Оценка полезности</span>
                  </div>
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-2xl font-black text-slate-900 leading-none">{healthScore}</span>
                    <span className="text-xs font-bold text-slate-500"> / 10</span>
                  </div>
                </div>

                {/* Visual Color Gauge Bar (Red -> Yellow -> Green) with Knob */}
                <div className="relative w-full h-3 rounded-full bg-slate-200/80 shadow-inner overflow-visible">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500" />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-slate-800 transition-all duration-300"
                    style={{ left: `${Math.min(95, Math.max(5, (healthScore / 10) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Attached Photo if available */}
              {selectedMealModal.photo_url && (
                <div className="relative rounded-2xl overflow-hidden aspect-video bg-slate-100 border border-slate-200 shadow-sm">
                  <img
                    src={selectedMealModal.photo_url}
                    alt={selectedMealModal.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 bg-slate-900/70 backdrop-blur-sm text-white px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1">
                    <span>📸 Загруженное фото</span>
                  </div>
                </div>
              )}

              {/* Title, Meal Type & Portion Controller (- 1 +) */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-extrabold text-slate-900 leading-tight">
                    {selectedMealModal.title}
                  </h2>
                  <span
                    className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-bold border mt-1 ${getMealTypeColor(
                      selectedMealModal.meal_type
                    )}`}
                  >
                    {getMealTypeName(selectedMealModal.meal_type)}
                  </span>
                </div>

                {/* Portion Counter (- 1 +) */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-1 shadow-sm flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0.25, Math.round((portionCount - 0.25) * 100) / 100);
                      setPortionCount(next);
                    }}
                    disabled={portionCount <= 0.25}
                    className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 font-extrabold flex items-center justify-center disabled:opacity-30 transition-all text-base"
                    title="Уменьшить порцию (шаг 0.25)"
                  >
                    −
                  </button>

                  <div className="px-2 text-center min-w-[36px]">
                    <span className="text-sm font-black text-slate-900 block leading-none">{portionCount}</span>
                    <span className="text-[8px] font-bold text-slate-400 block uppercase mt-0.5">порц.</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.round((portionCount + 0.25) * 100) / 100;
                      setPortionCount(next);
                    }}
                    className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 font-extrabold flex items-center justify-center transition-all text-base"
                    title="Увеличить порцию (шаг 0.25)"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* BZhUK Macro Breakdown Cards */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-700">
                    Распределение БЖУК {portionCount !== 1 ? `(${portionCount} порц.)` : ''}
                  </h4>
                  <span className="text-xs font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-100">
                    {scaledCals} ккал
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 bg-blue-50/80 rounded-2xl border border-blue-100">
                    <span className="text-[10px] font-bold text-blue-500 block">Белки</span>
                    <span className="text-sm font-black text-blue-700 block mt-0.5">
                      {Math.round(scaledProteins)}г
                    </span>
                    <span className="text-[9px] text-blue-400 font-semibold block mt-0.5">
                      {Math.round(scaledProteins * 4)} ккал
                    </span>
                  </div>

                  <div className="p-2.5 bg-amber-50/80 rounded-2xl border border-amber-100">
                    <span className="text-[10px] font-bold text-amber-500 block">Жиры</span>
                    <span className="text-sm font-black text-amber-700 block mt-0.5">
                      {Math.round(scaledFats)}г
                    </span>
                    <span className="text-[9px] text-amber-400 font-semibold block mt-0.5">
                      {Math.round(scaledFats * 9)} ккал
                    </span>
                  </div>

                  <div className="p-2.5 bg-emerald-50/80 rounded-2xl border border-emerald-100">
                    <span className="text-[10px] font-bold text-emerald-500 block">Углеводы</span>
                    <span className="text-sm font-black text-emerald-700 block mt-0.5">
                      {Math.round(scaledCarbs)}г
                    </span>
                    <span className="text-[9px] text-emerald-400 font-semibold block mt-0.5">
                      {Math.round(scaledCarbs * 4)} ккал
                    </span>
                  </div>

                  <div className="p-2.5 bg-teal-50/80 rounded-2xl border border-teal-100">
                    <span className="text-[10px] font-bold text-teal-500 block">Клетчатка</span>
                    <span className="text-sm font-black text-teal-700 block mt-0.5">
                      {Math.round(scaledFiber)}г
                    </span>
                    <span className="text-[9px] text-teal-400 font-semibold block mt-0.5">
                      Пищ. вола
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Comments and Calculation Analysis */}
              <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-amber-100/50 p-4 rounded-2xl border border-orange-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-950">
                    <Sparkles className="w-4 h-4 text-orange-500 fill-orange-400" />
                    <span>ИИ-Комментарий & Рекомендация</span>
                  </div>
                  {selectedMealModal.confidence && (
                    <span className="text-[9px] font-bold bg-orange-200 text-orange-900 px-2 py-0.5 rounded-full">
                      Точность {Math.round(selectedMealModal.confidence * 100)}%
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-700 leading-relaxed font-medium bg-white/80 backdrop-blur-sm p-3 rounded-xl border border-orange-100">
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
                      fiber_g: scaledFiber
                    };
                    onUpdateMeal(updatedMeal);
                    setSelectedMealModal(updatedMeal);
                  }}
                  className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 active:scale-[0.99] text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Сохранить порцию ({portionCount} порц. = {scaledCals} ккал)</span>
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
                  className="py-2.5 px-4 bg-red-50 text-red-600 hover:bg-red-100 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-red-200"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Удалить</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMealModal(null)}
                  className="flex-1 py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl shadow-md"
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
          <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4 fill-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">ИИ-Анализ разиона за день</h3>
                  <p className="text-[10px] text-slate-500">
                    {selectedDate || 'За сегодня'} • {meals.length} приемов пищи
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAnalysisModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Loading State */}
            {isAnalyzing && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center mx-auto animate-bounce border border-orange-200">
                  <RefreshCw className="w-6 h-6 animate-spin" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">ИИ анализирует ваш рацион...</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Оцениваем суммарную калорийность, баланс белков, жиров, углеводов и клетчатки, а также подбираем рекомендации.
                </p>
              </div>
            )}

            {/* Error State */}
            {!isAnalyzing && analysisError && (
              <div className="bg-red-50 p-4 rounded-2xl border border-red-200 text-center space-y-2">
                <AlertCircle className="w-6 h-6 text-red-500 mx-auto" />
                <h4 className="text-xs font-bold text-red-800">Ошибка анализа</h4>
                <p className="text-xs text-red-600">{analysisError}</p>
                <button
                  onClick={handleAnalyzeDay}
                  className="mt-2 px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-xl shadow-sm"
                >
                  Попробовать снова
                </button>
              </div>
            )}

            {/* Analysis Result */}
            {!isAnalyzing && analysisResult && (
              <div className="space-y-3.5">
                {/* Score & Status Banner */}
                <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100 p-4 rounded-2xl border border-orange-200 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wider block">Оценка дня</span>
                    <h3 className="text-base font-black text-slate-900 leading-tight mt-0.5">
                      {analysisResult.status_title}
                    </h3>
                  </div>
                  <div className="bg-white px-3.5 py-2 rounded-2xl border border-orange-200 text-center shadow-sm">
                    <span className="text-lg font-black text-orange-600 block leading-none">
                      {analysisResult.score}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400">Балл ИИ</span>
                  </div>
                </div>

                {/* Summary Card */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                  <h4 className="text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                    <span>📊</span>
                    <span>Общий разбор рациона</span>
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed font-medium">
                    {analysisResult.summary}
                  </p>
                </div>

                {/* Pros list */}
                {analysisResult.pros && analysisResult.pros.length > 0 && (
                  <div className="bg-emerald-50/80 p-3.5 rounded-2xl border border-emerald-200/80 space-y-1.5">
                    <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Плюсы вашего рациона</span>
                    </h4>
                    <ul className="space-y-1">
                      {analysisResult.pros.map((pro, idx) => (
                        <li key={idx} className="text-xs text-emerald-900 flex items-start gap-1.5 font-medium">
                          <span className="text-emerald-500 font-bold">•</span>
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Recommendations list */}
                {analysisResult.recommendations && analysisResult.recommendations.length > 0 && (
                  <div className="bg-amber-50/80 p-3.5 rounded-2xl border border-amber-200/80 space-y-1.5">
                    <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                      <span>Рекомендации и советы</span>
                    </h4>
                    <ul className="space-y-1">
                      {analysisResult.recommendations.map((rec, idx) => (
                        <li key={idx} className="text-xs text-amber-900 flex items-start gap-1.5 font-medium">
                          <span className="text-amber-500 font-bold">•</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Macro Evaluation */}
                {analysisResult.macro_evaluation && (
                  <div className="bg-blue-50/80 p-3.5 rounded-2xl border border-blue-200/80">
                    <h4 className="text-xs font-bold text-blue-950 mb-1 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-blue-600" />
                      <span>Баланс КБЖУК</span>
                    </h4>
                    <p className="text-xs text-blue-900 leading-relaxed font-medium">
                      {analysisResult.macro_evaluation}
                    </p>
                  </div>
                )}

                {/* Close Button */}
                <button
                  onClick={() => setShowAnalysisModal(false)}
                  className="w-full py-3 bg-slate-900 text-white font-bold text-xs rounded-xl shadow-md hover:bg-slate-800 transition-colors"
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
