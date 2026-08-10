import React, { useState } from 'react';
import { Dumbbell, Sparkles, Check, RefreshCw, X, Clock, Flame, Plus } from 'lucide-react';
import { WorkoutPlan, WorkoutLog, UserProfile } from '../types';

interface WorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  workoutPlan: WorkoutPlan;
  onRegeneratePlan: () => void;
  onLogWorkout: (workout: Omit<WorkoutLog, 'id'>) => void;
  selectedDate: string;
  isRegenerating: boolean;
  profile: UserProfile;
}

export const WorkoutModal: React.FC<WorkoutModalProps> = ({
  isOpen,
  onClose,
  workoutPlan,
  onRegeneratePlan,
  onLogWorkout,
  selectedDate,
  isRegenerating,
  profile
}) => {
  const [activeTab, setActiveTab] = useState<'ai_plan' | 'manual'>('ai_plan');

  // Manual workout state
  const [manualTitle, setManualTitle] = useState('Силовая тренировка');
  const [manualDuration, setManualDuration] = useState('45');
  const [manualCalories, setManualCalories] = useState('300');

  if (!isOpen) return null;

  // Find today's workout in plan schedule or fallback
  const todayWorkout = workoutPlan.schedule[0] || {
    day: "Сегодня",
    workout_name: "Силовая фуллбоди",
    type: "strength",
    estimated_calories_burn: 350,
    exercises: [
      { name: "Приседания", sets: 3, reps: "12-15" },
      { name: "Жим лежа / Отжимания", sets: 3, reps: "10-12" },
      { name: "Планка", sets: 3, reps: "45 сек" }
    ]
  };

  const handleLogAiWorkout = (workoutName: string, calories: number) => {
    onLogWorkout({
      date: selectedDate,
      title: workoutName,
      calories_burned: calories,
      duration_minutes: 45,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    });
    onClose();
  };

  const handleLogManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cals = parseInt(manualCalories, 10) || 0;
    const dur = parseInt(manualDuration, 10) || 30;

    onLogWorkout({
      date: selectedDate,
      title: manualTitle.trim() || 'Тренировка',
      calories_burned: cals,
      duration_minutes: dur,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">ИИ-Тренировки</h2>
              <p className="text-[10px] text-slate-500">План занятий и сожженные калории</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 p-1 rounded-2xl mb-4 text-xs font-bold">
          <button
            onClick={() => setActiveTab('ai_plan')}
            className={`flex-1 py-2 rounded-xl transition-all ${
              activeTab === 'ai_plan'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            ИИ-План на сегодня
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 rounded-xl transition-all ${
              activeTab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Записать вручную
          </button>
        </div>

        {activeTab === 'ai_plan' ? (
          <div className="space-y-4">
            {/* Today's Workout Focus */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 rounded-2xl relative overflow-hidden shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-2.5 py-0.5 rounded-full">
                  {workoutPlan.focus || 'Снижение веса и рельеф'}
                </span>
                <span className="text-[11px] text-slate-300 font-medium">
                  {workoutPlan.weekly_frequency} трен/нед
                </span>
              </div>

              <h3 className="text-base font-bold mt-2.5">{todayWorkout.workout_name}</h3>

              <div className="flex items-center gap-3 mt-3 text-xs text-slate-300 font-medium">
                <span className="flex items-center gap-1 text-emerald-400 font-bold">
                  <Flame className="w-4 h-4 fill-emerald-400" />
                  ~{todayWorkout.estimated_calories_burn} ккал
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  45 минут
                </span>
              </div>
            </div>

            {/* Exercises List */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 mb-2">Упражнения:</h4>
              <div className="space-y-2">
                {todayWorkout.exercises.map((ex, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 font-extrabold text-[11px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-800">{ex.name}</span>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-extrabold text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                        {ex.sets} × {ex.reps}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                onClick={() =>
                  handleLogAiWorkout(todayWorkout.workout_name, todayWorkout.estimated_calories_burn)
                }
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Засчитать эту тренировку (+{todayWorkout.estimated_calories_burn} ккал)</span>
              </button>

              <button
                onClick={onRegeneratePlan}
                disabled={isRegenerating}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl flex items-center justify-center gap-2 border border-slate-200 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin text-orange-500' : ''}`} />
                <span>{isRegenerating ? 'ИИ создает новый план...' : 'Пересоздать план'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Manual Workout Form */
          <form onSubmit={handleLogManualSubmit} className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Название активности</label>
              <input
                type="text"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-emerald-500 focus:outline-none"
                placeholder="Силовая, Бег, Плавание..."
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Длительность (мин)</label>
                <input
                  type="number"
                  value={manualDuration}
                  onChange={(e) => setManualDuration(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Сожжено (ккал)</label>
                <input
                  type="number"
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs font-semibold mt-1 focus:border-emerald-500 focus:outline-none"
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
