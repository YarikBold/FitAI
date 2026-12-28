import React, { useState } from 'react';
import {
  Lightbulb,
  House,
  Trees,
  Dumbbell,
  Check,
  RefreshCw,
  X,
  Clock,
  Flame,
  Plus,
  Calendar,
} from 'lucide-react';
import { WorkoutPlan, WorkoutLog, UserProfile, DailyWorkout } from '../types';
import { WorkoutRestTimer } from './WorkoutRestTimer';
import { useWorkout } from '../context/WorkoutContext';
import { getTodayString } from '../lib/storage';

interface WorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Optional overrides if used outside provider, otherwise reads from WorkoutContext
  workoutPlan?: WorkoutPlan;
  onRegeneratePlan?: () => void;
  onLogWorkout?: (workout: Omit<WorkoutLog, 'id'>) => void;
  selectedDate?: string;
  isRegenerating?: boolean;
  profile?: UserProfile;
}

export const WorkoutModal: React.FC<WorkoutModalProps> = ({
  isOpen,
  onClose,
  workoutPlan: propWorkoutPlan,
  onRegeneratePlan: propOnRegeneratePlan,
  onLogWorkout: propOnLogWorkout,
  selectedDate: propSelectedDate,
  isRegenerating: propIsRegenerating,
  profile: propProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'ai_plan' | 'manual'>('ai_plan');

  // Manual workout form state
  const [manualTitle, setManualTitle] = useState('Силовая тренировка');
  const [manualDuration, setManualDuration] = useState('45');
  const [manualCalories, setManualCalories] = useState('300');

  // Consume single source of truth from WorkoutContext
  const workoutContext = useWorkout();

  if (!isOpen) return null;

  // Derive reactive single source of truth:
  // Prefer WorkoutContext's activeWorkout which is always synchronized with schedule edits
  const activeWorkout: DailyWorkout = workoutContext?.activeWorkout || {
    day: 'Сегодня',
    workout_name: 'Силовая фуллбоди',
    type: 'strength',
    estimated_calories_burn: 350,
    duration_minutes: 45,
    exercises: [
      { name: 'Приседания', sets: 3, reps: '12-15' },
      { name: 'Жим лежа / Отжимания', sets: 3, reps: '10-12' },
      { name: 'Планка', sets: 3, reps: '45 сек' },
    ],
  };

  const plan = workoutContext?.workoutPlan ||
    propWorkoutPlan || {
      weekly_frequency: 3,
      focus: 'Снижение веса и рельеф',
      schedule: [],
    };

  const currentDateStr = propSelectedDate || workoutContext?.selectedDate || getTodayString();
  const activeDayLabel = workoutContext?.activeDayName || activeWorkout.day || 'Сегодня';
  const isRegenerating = propIsRegenerating ?? workoutContext?.isGeneratingAi ?? false;

  const handleLogAiWorkout = () => {
    const workoutName = activeWorkout.workout_name || 'Персональная тренировка';
    const calories = activeWorkout.estimated_calories_burn || 300;
    const duration = activeWorkout.duration_minutes || 45;

    if (propOnLogWorkout) {
      propOnLogWorkout({
        date: currentDateStr,
        title: workoutName,
        calories_burned: calories,
        duration_minutes: duration,
        logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      });
    } else if (workoutContext?.logWorkoutForActiveDay) {
      workoutContext.logWorkoutForActiveDay({
        workout_name: workoutName,
        estimated_calories_burn: calories,
        duration_minutes: duration,
      });
    }
    onClose();
  };

  const handleLogManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cals = parseInt(manualCalories, 10) || 0;
    const dur = parseInt(manualDuration, 10) || 30;

    const logData: Omit<WorkoutLog, 'id'> = {
      date: currentDateStr,
      title: manualTitle.trim() || 'Тренировка',
      calories_burned: cals,
      duration_minutes: dur,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };

    if (propOnLogWorkout) {
      propOnLogWorkout(logData);
    } else if (workoutContext?.logWorkoutForActiveDay) {
      workoutContext.logWorkoutForActiveDay({
        workout_name: manualTitle.trim() || 'Тренировка',
        estimated_calories_burn: cals,
        duration_minutes: dur,
      });
    }
    onClose();
  };

  const handleRegenerate = () => {
    if (propOnRegeneratePlan) {
      propOnRegeneratePlan();
    } else if (workoutContext?.regeneratePlanFromProfile) {
      workoutContext.regeneratePlanFromProfile();
    }
  };

  const venueLabel =
    activeWorkout.venue === 'home' ? 'Дома' : activeWorkout.venue === 'outdoor' ? 'На улице' : 'В зале';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">ИИ-Тренировки</h2>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300">
                  {activeDayLabel}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                План занятий и синхронизация с графиком
              </p>
            </div>
          </div>
          <button
            aria-label="Закрыть тренировку"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl mb-4 text-xs font-bold">
          <button
            onClick={() => setActiveTab('ai_plan')}
            className={`flex-1 py-2 rounded-xl transition-all ${
              activeTab === 'ai_plan'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            ИИ-План на {activeDayLabel}
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 rounded-xl transition-all ${
              activeTab === 'manual'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Записать вручную
          </button>
        </div>

        {activeTab === 'ai_plan' ? (
          <div className="space-y-4">
            {/* Active Workout Card (Single Source of Truth) */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 rounded-2xl relative overflow-hidden shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-2.5 py-1 rounded-xl max-w-[230px] sm:max-w-[260px] truncate whitespace-nowrap shrink-0"
                  title={plan.focus || 'Снижение веса и рельеф'}
                >
                  {plan.focus || 'Снижение веса и рельеф'}
                </span>
                <span className="text-[11px] text-slate-300 font-bold flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  {activeDayLabel}
                </span>
              </div>

              <h3 className="text-base font-bold mt-2.5 text-white leading-snug">
                {activeWorkout.workout_name}
              </h3>

              <div className="flex items-center gap-3 mt-3 text-xs text-slate-300 font-medium flex-wrap">
                <span className="flex items-center gap-1 text-emerald-400 font-bold whitespace-nowrap">
                  <Flame className="w-4 h-4 fill-emerald-400" />~{activeWorkout.estimated_calories_burn || 0}{' '}
                  ккал
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {activeWorkout.duration_minutes ||
                    (activeWorkout.type === 'rest' ||
                    activeWorkout.workout_name.toLowerCase().includes('разминка')
                      ? 10
                      : 45)}{' '}
                  минут
                </span>
                {activeWorkout.venue && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-amber-300 font-semibold whitespace-nowrap">
                      {activeWorkout.venue === 'home' ? (
                        <House size={15} />
                      ) : activeWorkout.venue === 'outdoor' ? (
                        <Trees size={15} />
                      ) : (
                        <Dumbbell size={15} />
                      )}
                      {venueLabel}
                    </span>
                  </>
                )}
              </div>

              {activeWorkout.notes && (
                <div className="mt-2.5 pt-2 border-t border-slate-700/60 text-[11px] text-slate-300 leading-relaxed">
                  <Lightbulb className="inline-block align-text-bottom" size={15} aria-hidden="true" />{' '}
                  {activeWorkout.notes}
                </div>
              )}
            </div>

            {/* Exercises List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Упражнения ({activeWorkout.exercises?.length || 0}):
                  </h4>
                  {activeWorkout.exercises && activeWorkout.exercises.length > 0 && (
                    <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/80">
                      {
                        activeWorkout.exercises.filter((ex) => workoutContext?.completedExercises?.[ex.name])
                          .length
                      }{' '}
                      / {activeWorkout.exercises.length} выполнено
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Нажмите для отметки
                </span>
              </div>

              <div className="space-y-2">
                {activeWorkout.exercises && activeWorkout.exercises.length > 0 ? (
                  activeWorkout.exercises.map((ex, idx) => {
                    const isChecked = Boolean(workoutContext?.completedExercises?.[ex.name]);

                    return (
                      <div
                        key={idx}
                        onClick={() => workoutContext?.toggleExerciseCheck(ex.name)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer select-none flex items-center justify-between gap-3 active:scale-[0.99] ${
                          isChecked
                            ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700/80 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/90 dark:hover:bg-slate-700/70 border-slate-100 dark:border-slate-700/80'
                        }`}
                        title={
                          isChecked ? 'Нажмите, чтобы снять отметку' : 'Нажмите, чтобы отметить выполненным'
                        }
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Number badge / Checkbox */}
                          <div
                            className={`w-6 h-6 rounded-lg font-extrabold text-[11px] flex items-center justify-center shrink-0 transition-colors ${
                              isChecked
                                ? 'bg-emerald-500 text-white shadow-xs'
                                : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {isChecked ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : idx + 1}
                          </div>

                          <div className="min-w-0 flex-1">
                            <span
                              className={`text-xs font-bold block leading-snug break-words transition-all ${
                                isChecked
                                  ? 'line-through text-emerald-900 dark:text-emerald-300'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {ex.name}
                            </span>
                            {ex.notes && (
                              <span
                                className={`text-[10px] block mt-0.5 ${
                                  isChecked
                                    ? 'text-emerald-700/80 dark:text-emerald-400/80'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {ex.notes}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Sets & Reps Count Badge */}
                        <div className="shrink-0 flex items-center gap-1.5 justify-end">
                          {isChecked && (
                            <span className="hidden xs:inline-flex text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded-lg">
                              Готово
                            </span>
                          )}
                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-xl border whitespace-nowrap inline-flex items-center shadow-xs transition-colors ${
                              isChecked
                                ? 'bg-emerald-100/90 dark:bg-emerald-900/80 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
                                : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-600'
                            }`}
                          >
                            {ex.sets} × {ex.reps}
                            {ex.weight_kg ? ` • ${ex.weight_kg}кг` : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                    День отдыха или упражнения не заданы
                  </div>
                )}
              </div>
            </div>

            {/* Rest Countdown Timer between sets */}
            <WorkoutRestTimer initialSeconds={60} />

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                onClick={handleLogAiWorkout}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
              >
                <Check className="w-4 h-4" />
                <span>Засчитать эту тренировку (+{activeWorkout.estimated_calories_burn || 0} ккал)</span>
              </button>

              <button
                onClick={handleRegenerate}
                disabled={isRegenerating}
                className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-2xl flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin text-orange-500' : ''}`}
                />
                <span>{isRegenerating ? 'ИИ создает новый план...' : 'Пересоздать план'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Manual Workout Form */
          <form onSubmit={handleLogManualSubmit} className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Название активности
              </label>
              <input
                type="text"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="w-full p-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold mt-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                placeholder="Силовая, Бег, Плавание..."
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Длительность (мин)
                </label>
                <input
                  type="number"
                  value={manualDuration}
                  onChange={(e) => setManualDuration(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold mt-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Сожжено (ккал)</label>
                <input
                  type="number"
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold mt-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 mt-4"
            >
              <Plus className="w-4 h-4" />
              <span>Записать тренировку</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
