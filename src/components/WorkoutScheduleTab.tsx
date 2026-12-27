import {getLocalDateString,getTodayString} from '../lib/storage';
import React, { useState, useRef, useEffect } from 'react';
import {
  Dumbbell,
  Calendar,
  Sparkles,
  Edit3,
  CheckCircle2,
  Plus,
  Trash2,
  Save,
  X,
  Coffee,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Clock,
  HeartPulse,
  Activity,
  Layers,
  Check,
  MapPin
} from 'lucide-react';
import { UserProfile, DailyWorkout, ExerciseItem, WorkoutPlan } from '../types';
import { DAYS_OF_WEEK, generateScheduleForProfile, getDayNameFromDate, adaptWorkoutForVenue } from '../lib/workoutSchedule';

interface WorkoutScheduleTabProps {
  profile: UserProfile;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onSaveProfile: (profile: UserProfile) => void;
  onLogWorkout: (title: string, calories: number, duration: number) => void;
  onGenerateAiPlan: (profile: UserProfile) => void;
  isGeneratingAi: boolean;
}

export const WorkoutScheduleTab: React.FC<WorkoutScheduleTabProps> = ({
  profile,
  selectedDate,
  onSelectDate,
  onSaveProfile,
  onLogWorkout,
  onGenerateAiPlan,
  isGeneratingAi
}) => {
  // Ensure we have a valid workout schedule initialized
  const workoutPlan: WorkoutPlan =
    profile.workout_plan && profile.workout_plan.schedule && profile.workout_plan.schedule.length > 0
      ? profile.workout_plan
      : generateScheduleForProfile(profile);

  // Active selected day of week (defaults to the day corresponding to selectedDate)
  const currentDayName = getDayNameFromDate(selectedDate);
  const activeDayName = currentDayName;
  const [isEditing, setIsEditing] = useState(false);
  useEffect(()=>setIsEditing(false),[selectedDate]);

  // Horizontal day selector scroll container and button refs
  const daysContainerRef = useRef<HTMLDivElement>(null);
  const dayButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  // Mouse drag-to-scroll state for desktop ribbon scrolling
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // Auto-scroll active day into view when activeDayName changes
  useEffect(() => {
    const activeBtn = dayButtonRefs.current[activeDayName];
    if (activeBtn && daysContainerRef.current) {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }
  }, [activeDayName]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!daysContainerRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - daysContainerRef.current.offsetLeft);
    setScrollLeft(daysContainerRef.current.scrollLeft);
  };

  const handleMouseLeaveOrUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !daysContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - daysContainerRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    daysContainerRef.current.scrollLeft = scrollLeft - walk;
  };

  // Find workout for active day
  const activeWorkout: DailyWorkout =
    workoutPlan.schedule.find((w) => w.day.toLowerCase() === activeDayName.toLowerCase()) || {
      day: activeDayName,
      workout_name: 'День отдыха',
      type: 'rest',
      estimated_calories_burn: 0,
      exercises: []
    };

  // State for modal / inline editing

  const [editWorkoutName, setEditWorkoutName] = useState<string>(activeWorkout.workout_name);
  const [editWorkoutType, setEditWorkoutType] = useState<DailyWorkout['type']>(activeWorkout.type || 'rest');
  const [editCalories, setEditCalories] = useState<number>(activeWorkout.estimated_calories_burn || 0);
  const [editExercises, setEditExercises] = useState<ExerciseItem[]>(activeWorkout.exercises || []);

  // Exercise completion state
  const completedExercises = profile.completedExercises || {};

  // When active day changes, update edit form states
  const handleSelectDay = (dayName: string) => {
    const date = new Date(selectedDate+'T12:00:00');
    date.setDate(date.getDate()+DAYS_OF_WEEK.indexOf(dayName)-DAYS_OF_WEEK.indexOf(currentDayName));
    onSelectDate(getLocalDateString(date));
    setIsEditing(false);
    const targetW = workoutPlan.schedule.find((w) => w.day.toLowerCase() === dayName.toLowerCase());
    if (targetW) {
      setEditWorkoutName(targetW.workout_name);
      setEditWorkoutType(targetW.type || 'rest');
      setEditCalories(targetW.estimated_calories_burn || 0);
      setEditExercises(targetW.exercises || []);
    }
  };

  // Switch to next or previous day
  const handlePrevDay = () => {
    const currentIndex = DAYS_OF_WEEK.indexOf(activeDayName);
    const prevIndex = (currentIndex - 1 + 7) % 7;
    handleSelectDay(DAYS_OF_WEEK[prevIndex]);
  };

  const handleNextDay = () => {
    const currentIndex = DAYS_OF_WEEK.indexOf(activeDayName);
    const nextIndex = (currentIndex + 1) % 7;
    handleSelectDay(DAYS_OF_WEEK[nextIndex]);
  };

  // Start editing current day
  const handleStartEdit = () => {
    setEditWorkoutName(activeWorkout.workout_name);
    setEditWorkoutType(activeWorkout.type || 'rest');
    setEditCalories(activeWorkout.estimated_calories_burn || 0);
    setEditExercises(activeWorkout.exercises ? [...activeWorkout.exercises] : []);
    setIsEditing(true);
  };

  // Toggle Rest vs Workout for the active day directly
  const handleToggleRestDay = () => {
    const isCurrentlyRest = activeWorkout.type === 'rest' || activeWorkout.workout_name.toLowerCase().includes('выходной');
    const newType: DailyWorkout['type'] = isCurrentlyRest ? 'strength' : 'rest';
    const newName = isCurrentlyRest ? 'Персональная тренировка' : 'Выходной / День восстановления';
    const newCals = isCurrentlyRest ? 250 : 0;

    updateScheduleForDay(activeDayName, {
      workout_name: newName,
      type: newType,
      estimated_calories_burn: newCals,
      exercises: isCurrentlyRest
        ? [
            { name: 'Приседания / Зарядка', sets: 3, reps: '15' },
            { name: 'Отжимания', sets: 3, reps: '12' },
            { name: 'Планка', sets: 3, reps: '45 сек' }
          ]
        : [{ name: 'Легкая растяжка и отдых', sets: 1, reps: '15 мин' }]
    });
  };

  // Save edited workout for active day
  const handleSaveEdit = () => {
    if (!editWorkoutName.trim() || editCalories < 0 || editExercises.some(e=>!e.name.trim() || !String(e.reps).trim() || e.sets<1)) {
      alert('Проверьте название, калории и упражнения.'); return;
    }
    updateScheduleForDay(activeDayName, {
      workout_name: editWorkoutName,
      type: editWorkoutType,
      estimated_calories_burn: editWorkoutType==='rest' ? 0 : editCalories,
      exercises: editExercises
    });
    setIsEditing(false);
  };

  // Helper to update schedule in profile & persist
  const updateScheduleForDay = (dayName: string, updatedWorkout: Partial<DailyWorkout>) => {
    const existingSchedule = [...workoutPlan.schedule];
    const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === dayName.toLowerCase());

    if (dayIndex >= 0) {
      existingSchedule[dayIndex] = {
        ...existingSchedule[dayIndex],
        ...updatedWorkout
      };
    } else {
      existingSchedule.push({
        day: dayName,
        workout_name: updatedWorkout.workout_name || 'Тренировка',
        type: updatedWorkout.type || 'strength',
        estimated_calories_burn: updatedWorkout.estimated_calories_burn ?? 200,
        exercises: updatedWorkout.exercises || []
      });
    }

    const updatedPlan: WorkoutPlan = {
      ...workoutPlan,
      weekly_frequency: existingSchedule.filter(w=>w.type!=='rest').length,
      schedule: existingSchedule
    };

    const updatedProfile: UserProfile = {
      ...profile,
      workout_venue: updatedWorkout.venue ?? profile.workout_venue,
      workout_plan: updatedPlan
    };

    onSaveProfile(updatedProfile);
  };

  const handleSelectVenue = (venue: 'home' | 'outdoor' | 'gym') => {
    const adapted = adaptWorkoutForVenue(activeWorkout, venue);
    updateScheduleForDay(activeDayName, adapted);

  };

  // Reset/Regenerate schedule based on profile activity parameters
  const handleRegenerateFromProfile = () => {
    if (!confirm('Заменить текущий график и все правки?')) return;
    const newPlan = generateScheduleForProfile(profile);
    const updatedProfile: UserProfile = {
      ...profile,
      workout_plan: newPlan
    };
    onSaveProfile(updatedProfile);
  };

  // Add exercise to edit form
  const handleAddExercise = () => {
    setEditExercises([
      ...editExercises,
      { name: 'Новое упражнение', sets: 3, reps: '12 повторений' }
    ]);
  };

  const handleRemoveExercise = (index: number) => {
    setEditExercises(editExercises.filter((_, i) => i !== index));
  };

  const handleExerciseChange = (index: number, field: keyof ExerciseItem, value: any) => {
    const updated = [...editExercises];
    updated[index] = { ...updated[index], [field]: value };
    setEditExercises(updated);
  };

  // Toggle exercise checkbox
  const toggleExerciseCheck = (exName: string) => {
    if (selectedDate > getTodayString()) return;
    const updated = {...completedExercises};
    if (updated[exName]) delete updated[exName];
    else updated[exName] = true;
    onSaveProfile({...profile,completedExercises:updated});
  };

  // Log workout to daily activity
  const handleLogActiveWorkout = () => {
    onLogWorkout(
      activeWorkout.workout_name,
      activeWorkout.estimated_calories_burn ?? 200,
      45
    );
  };

  // Count workout days vs rest days
  const workoutCount = workoutPlan.schedule.filter(
    (w) => w.type !== 'rest' && !w.workout_name.toLowerCase().includes('выходной')
  ).length;
  const restCount = 7 - workoutCount;

  const isRestDay = activeWorkout.type === 'rest' || activeWorkout.workout_name.toLowerCase().includes('выходной');

  // Activity level translation badge
  const activityLevelText =
    profile.activity_level === 'sedentary'
      ? 'Сидячий образ жизни'
      : profile.activity_level === 'light'
      ? 'Легкая активность (1-2 трен.)'
      : profile.activity_level === 'moderate'
      ? 'Умеренная активность (3-4 трен.)'
      : profile.activity_level === 'high'
      ? 'Высокая активность (5+ трен.)'
      : 'Экстремальный спорт';

  return (
    <div className="space-y-4 max-w-md mx-auto pb-10">
      {/* Header Banner: Activity Level Context & Profile Synergy */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-4 shadow-xl border border-slate-700/60 relative overflow-hidden space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-orange-500/20 text-orange-400 border border-orange-500/30 flex items-center justify-center">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white leading-none">
                График Тренировок
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Индивидуальный план по дням недели
              </p>
            </div>
          </div>

          <button
            onClick={() => onGenerateAiPlan(profile)}
            disabled={isGeneratingAi}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
            title="Обновить график через ИИ"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isGeneratingAi ? 'animate-spin' : ''}`} />
            <span>{isGeneratingAi ? 'ИИ строит...' : 'ИИ-План'}</span>
          </button>
        </div>

        {/* Schedule Summary & Activity Level */}
        <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/10 space-y-2 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 text-slate-200">
              <Activity className="w-3.5 h-3.5 text-orange-400" />
              <span>Режим активности:</span>
              <strong className="text-amber-300 font-bold">{activityLevelText}</strong>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-lg font-extrabold">
                🏋️ {workoutCount} трен.
              </span>
              <span className="bg-sky-500/20 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-lg font-extrabold">
                😴 {restCount} вых.
              </span>
            </div>
          </div>

          {/* Sedentary Special Requirement Banner */}
          {profile.activity_level === 'sedentary' && (
            <div className="bg-amber-500/15 border border-amber-400/30 rounded-xl p-2 flex items-start gap-2 text-[11px] text-amber-200 leading-snug">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Сидячий образ жизни:</strong> В ваш график даже в дни отдыха включена обязательная легкая 10-минутная разминка и растяжка спины для сохранения здоровья суставов.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Days of Week Tabs Switcher */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-orange-500" />
              <span>Выберите день недели:</span>
              <strong className="text-orange-600 font-black ml-1 text-xs">{activeDayName}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handlePrevDay}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center gap-0.5"
              title="Предыдущий день"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Пред.</span>
            </button>
            <button
              onClick={handleNextDay}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center gap-0.5"
              title="Следующий день"
            >
              <span>След.</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Days Pills Horizontal Scroll */}
        <div
          ref={daysContainerRef}
          onMouseDown={handleMouseDown}
          onMouseLeave={handleMouseLeaveOrUp}
          onMouseUp={handleMouseLeaveOrUp}
          onMouseMove={handleMouseMove}
          className="flex gap-2 overflow-x-auto pb-2 pt-0.5 scrollbar-none snap-x touch-pan-x cursor-grab active:cursor-grabbing select-none"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {DAYS_OF_WEEK.map((day) => {
            const dayWorkout = workoutPlan.schedule.find(
              (w) => w.day.toLowerCase() === day.toLowerCase()
            );
            const isDayRest =
              !dayWorkout ||
              dayWorkout.type === 'rest' ||
              dayWorkout.workout_name.toLowerCase().includes('выходной');

            const isSelected = activeDayName.toLowerCase() === day.toLowerCase();

            return (
              <button
                key={day}
                ref={(el) => {
                  dayButtonRefs.current[day] = el;
                }}
                onClick={() => handleSelectDay(day)}
                className={`px-3 py-2 rounded-2xl text-xs font-extrabold transition-all shrink-0 flex flex-col items-center justify-center gap-0.5 border min-w-[95px] snap-center ${
                  isSelected
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-500 shadow-md shadow-orange-500/20 scale-[1.02]'
                    : isDayRest
                    ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    : 'bg-orange-50/80 text-orange-950 border-orange-200 hover:bg-orange-100'
                }`}
              >
                {/* Clearly display full Day Name */}
                <span className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                  {day}
                </span>
                <span className={`text-[10px] font-bold ${isSelected ? 'text-orange-100' : isDayRest ? 'text-sky-600' : 'text-orange-600'}`}>
                  {isDayRest ? '😴 Выходной' : '🏋️ Тренировка'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Day Workout Card */}
      <div className="bg-white rounded-3xl p-4 shadow-lg border border-slate-200 space-y-4 relative">
        {/* Status Badge & Workout Title */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                  isRestDay
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {isRestDay ? '😴 ВЫХОДНОЙ ДЕНЬ' : '🏋️‍♂️ ТРЕНИРОВОЧНЫЙ ДЕНЬ'}
              </span>
            </div>

            <h3 className="text-base font-black text-slate-900 mt-1">
              {activeWorkout.workout_name}
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleToggleRestDay}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all ${
                isRestDay
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
              }`}
              title="Переключить между днем тренировки и выходным"
            >
              {isRestDay ? '+ Сделать тренировкой' : 'Сделать выходным'}
            </button>

            <button
              onClick={handleStartEdit}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
              title="Редактировать график на этот день"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Venue Location Selector (Home, Outdoor, Gym) */}
        {!isRestDay && (
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-orange-500" />
                <span>Место тренировки</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'home', label: 'Дома', icon: '🏠' },
                { id: 'outdoor', label: 'На улице', icon: '🌳' },
                { id: 'gym', label: 'В зале', icon: '🏋️' }
              ].map((v) => {
                const isSelected = (activeWorkout.venue || profile.workout_venue || 'home') === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectVenue(v.id as 'home' | 'outdoor' | 'gym')}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all border ${
                      isSelected
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-500 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{v.icon}</span>
                    <span>{v.label}</span>
                    {isSelected && <Check className="w-3 h-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Edit Form Modal / Panel */}
        {isEditing ? (
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                <span>Редактировать график на {activeDayName}</span>
              </h4>
              <button
                onClick={() => setIsEditing(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">Название тренировки</label>
                <input
                  type="text"
                  value={editWorkoutName}
                  onChange={(e) => setEditWorkoutName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-0.5">Тип</label>
                  <select
                    value={editWorkoutType}
                    onChange={(e) => setEditWorkoutType(e.target.value as any)}
                    className="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                  >
                    <option value="strength">Силовая</option>
                    <option value="cardio">Кардио</option>
                    <option value="flexibility">Растяжка / Зарядка</option>
                    <option value="hiit">HIIT</option>
                    <option value="rest">Выходной (Отдых)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-600 block mb-0.5">Расход (ккал)</label>
                  <input
                    type="number"
                    value={editCalories}
                    onChange={(e) => setEditCalories(parseInt(e.target.value, 10) || 0)}
                    className="w-full p-2 border border-slate-200 rounded-xl bg-white font-semibold"
                  />
                </div>
              </div>

              {/* Exercises Editor List */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Список упражнений</span>
                  <button
                    onClick={handleAddExercise}
                    className="text-[11px] font-bold text-orange-600 hover:text-orange-700 flex items-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить</span>
                  </button>
                </div>

                {editExercises.map((ex, idx) => (
                  <div
                    key={idx}
                    className="bg-white p-2 rounded-xl border border-slate-200 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Название упражнения"
                        value={ex.name}
                        onChange={(e) => handleExerciseChange(idx, 'name', e.target.value)}
                        className="w-full p-1.5 border border-slate-200 rounded-lg font-semibold text-xs"
                      />
                      <button
                        onClick={() => handleRemoveExercise(idx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Подходы</span>
                        <input
                          type="number"
                          value={ex.sets}
                          onChange={(e) =>
                            handleExerciseChange(idx, 'sets', parseInt(e.target.value, 10) || 1)
                          }
                          className="w-full p-1 border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Повторения / Время</span>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) => handleExerciseChange(idx, 'reps', e.target.value)}
                          className="w-full p-1 border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Save & Cancel Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl shadow-sm text-xs flex items-center justify-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Сохранить изменения</span>
                </button>
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Normal Display of Workout */
          <div className="space-y-3">
            {/* Stats row */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Оценка расхода</span>
                  <strong className="text-slate-800 text-xs font-black">
                    ~{activeWorkout.estimated_calories_burn || 0} ккал
                  </strong>
                </div>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Длительность</span>
                  <strong className="text-slate-800 text-xs font-black">
                    {isRestDay ? '10-15 мин' : '30-45 мин'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Exercises List */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-slate-800 flex items-center justify-between">
                <span>План упражнений на этот день ({activeWorkout.exercises?.length || 0})</span>
                <span className="text-[10px] text-slate-400 font-normal">Отмечайте выполненное</span>
              </h4>

              {(!activeWorkout.exercises || activeWorkout.exercises.length === 0) ? (
                <div className="text-center py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
                  <Coffee className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  <p className="font-semibold">В этот день у вас запланирован отдых!</p>
                  <p className="text-[11px] text-slate-400">Нажмите «+ Сделать тренировкой», чтобы добавить активность.</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeWorkout.exercises.map((ex, i) => {
                    const code = [selectedDate,i,ex.name].join(':');
                    const isChecked = Boolean(completedExercises[code]);
                    return (
                      <div
                        key={i}
                        onClick={() => toggleExerciseCheck(code)}
                        className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isChecked
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                            : 'bg-slate-50 hover:bg-slate-100/80 border-slate-100 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                              isChecked
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>

                          <div>
                            <span
                              className={`text-xs font-bold block leading-snug ${
                                isChecked ? 'line-through text-emerald-800' : 'text-slate-900'
                              }`}
                            >
                              {ex.name}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              {ex.sets} подх. × {ex.reps}
                              {ex.weight_kg ? ` (${ex.weight_kg} кг)` : ''}
                            </span>
                          </div>
                        </div>

                        {isChecked && (
                          <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full">
                            Готово
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Action: Log Active Workout to Diary */}
            {!isRestDay && (
              <button
                disabled={selectedDate>getTodayString()} onClick={handleLogActiveWorkout}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] text-white font-black text-xs rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 mt-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{selectedDate>getTodayString() ? 'Будущая тренировка' : 'Записать '+activeWorkout.workout_name+' за '+selectedDate}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Auto Reset to Profile Baseline Button */}
      <div className="text-center pt-2">
        <button
          onClick={handleRegenerateFromProfile}
          className="text-xs font-bold text-slate-500 hover:text-orange-600 transition-colors underline underline-offset-2"
        >
          Сбросить и пересчитать график на основе параметров Профиля
        </button>
      </div>
    </div>
  );
};
