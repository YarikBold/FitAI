import { MealDetails, MealStrip, favoriteFromMeal } from './MealDetails';
import { apiFetch } from '../lib/supabase';
import React, { useState } from 'react';
import {
  ChartColumn,
  Dumbbell,
  Trash2,
  Clock,
  Scale,
  Sparkles,
  Plus,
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
  const [selectedId, selectMeal] = useState<string | null>(null);
  const selectedMeal = meals.find((meal) => meal.id === selectedId);
  const isFavorite = (meal: MealLog) =>
    favorites.some((f) => f.title.trim().toLowerCase() === meal.title.trim().toLowerCase());
  const toggle = (meal: MealLog) => {
    if (onToggleFavorite) onToggleFavorite(favoriteFromMeal(meal));
    else if (!isFavorite(meal)) onSaveNewFavorite?.(favoriteFromMeal(meal));
  };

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

  const hasEntries = meals.length > 0 || workouts.length > 0 || weights.length > 0;

  return (
    <div className="fit-feed">
      <div className="fit-between">
        <h2>{workouts.length || weights.length ? 'Записи за день' : 'Приёмы пищи'}</h2>
        <small>{meals.reduce((n, m) => n + m.calories, 0).toLocaleString('ru-RU')} ккал</small>
      </div>
      {!hasEntries ? (
        <div className="fit-empty">
          {isFutureDate ? (
            'Записи на будущие дни недоступны'
          ) : (
            <button onClick={onOpenFAB}>
              <Plus size={18} />
              Добавить запись
            </button>
          )}
        </div>
      ) : (
        <div className="fit-feed-list">
          <AnimatePresence initial={false} mode="popLayout">
            {/* Workouts First or Chronological */}
            {workouts.map((workout) =>
              workout.linked ? (
                <div
                  key={workout.id}
                  className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3 border border-[var(--hair)]"
                >
                  <span className="fit-tag">
                    <Dumbbell size={18} />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[var(--pine)]">Antigravity.me</span>
                    <h3 className="text-sm font-bold break-words">{workout.title}</h3>
                    <p className="text-xs text-[var(--dim)]">
                      {[
                        workout.duration_minutes ? workout.duration_minutes + ' мин' : '',
                        workout.set_count ? 'Подходов ' + workout.set_count : '',
                        workout.tonnage ? workout.tonnage.toLocaleString('ru-RU') + ' кг' : '',
                        workout.calories_unknown ? 'Расход неизвестен' : workout.calories_burned + ' ккал',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              ) : (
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
                      {workout.calories_unknown
                        ? 'Расход неизвестен'
                        : '+' + workout.calories_burned + ' ккал'}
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
              ),
            )}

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
              const isFav = isFavorite(meal);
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
                  className="fit-meal"
                >
                  <button className="fit-product" onClick={() => selectMeal(meal.id)} aria-haspopup="dialog">
                    <img
                      alt=""
                      referrerPolicy="no-referrer"
                      src={getFoodThumbnailUrl(meal.meal_type, meal.photo_url, meal.title)}
                    />
                    <span>
                      <strong>{meal.title}</strong>
                      <small>
                        {getMealTypeName(meal.meal_type)}
                        {meal.logged_at && ' · ' + formatLoggedAtTime(meal.logged_at)}
                      </small>
                      <MealStrip meal={meal} />
                    </span>
                    <b>
                      {meal.calories}
                      <small>ккал</small>
                    </b>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(meal);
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

      {meals.length > 0 && !isFutureDate && (
        <button className="fit-insight" onClick={handleAnalyzeDay}>
          <Sparkles size={17} />
          Проанализировать день с ИИ
        </button>
      )}
      {selectedMeal && (
        <MealDetails
          key={selectedMeal.id}
          meal={selectedMeal}
          meta={
            getMealTypeName(selectedMeal.meal_type) +
            (selectedMeal.logged_at ? ' · ' + formatLoggedAtTime(selectedMeal.logged_at) : '')
          }
          favorite={isFavorite(selectedMeal)}
          onFavorite={onToggleFavorite || onSaveNewFavorite ? () => toggle(selectedMeal) : undefined}
          onUpdate={onUpdateMeal}
          onDelete={() => onDeleteMeal(selectedMeal.id)}
          close={() => selectMeal(null)}
        />
      )}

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
                    <ChartColumn className="inline-block align-text-bottom" size={15} aria-hidden="true" />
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
