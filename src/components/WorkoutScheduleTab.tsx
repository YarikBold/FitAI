import { apiFetch } from '../lib/supabase';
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
  Activity,
  Check,
  MapPin,
  RefreshCw,
  Target,
  Zap,
  Loader2,
  Lightbulb,
  Bookmark,
} from 'lucide-react';
import { UserProfile, DailyWorkout, ExerciseItem, WorkoutPlan, NoteItem } from '../types';
import {
  DAYS_OF_WEEK,
  generateScheduleForProfile,
  getDayNameFromDate,
  getDateForDayName,
  adaptWorkoutForVenue,
} from '../lib/workoutSchedule';
import { loadNotes, saveNotes } from '../lib/storage';
import { useWorkout } from '../context/WorkoutContext';

interface WorkoutScheduleTabProps {
  profile: UserProfile;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onSaveProfile: (profile: UserProfile) => void;
  onLogWorkout: (title: string, calories: number, duration: number) => void;
  onGenerateAiPlan: (profile: UserProfile, venue?: 'home' | 'outdoor' | 'gym', focus?: string) => void;
  isGeneratingAi: boolean;
  currentUserEmail?: string;
  notes?: NoteItem[];
  onSaveNotes?: (notes: NoteItem[]) => void;
}

export const WorkoutScheduleTab: React.FC<WorkoutScheduleTabProps> = ({
  profile,
  selectedDate,
  onSelectDate,
  onSaveProfile,
  onLogWorkout,
  onGenerateAiPlan,
  isGeneratingAi,
  currentUserEmail,
  notes,
  onSaveNotes,
}) => {
  const workoutContext = useWorkout();

  // Ensure we have a valid workout schedule initialized from Single Source of Truth
  const workoutPlan: WorkoutPlan =
    workoutContext?.workoutPlan ||
    (profile.workout_plan && profile.workout_plan.schedule && profile.workout_plan.schedule.length > 0
      ? profile.workout_plan
      : generateScheduleForProfile(profile));

  // Active selected day of week (synchronized with WorkoutContext)
  const currentDayName = getDayNameFromDate(selectedDate);
  const activeDayName = workoutContext?.activeDayName || currentDayName;
  const setActiveDayName = (dayName: string) => {
    if (workoutContext?.setActiveDayName) {
      workoutContext.setActiveDayName(dayName);
    }
  };

  // Local Workout Cache for instantaneous switching between venues (Stage 1)
  const [workoutCache, setWorkoutCache] = useState<
    Record<string, Partial<Record<'home' | 'outdoor' | 'gym', DailyWorkout>>>
  >({});

  // Toast / Feedback for saving to notes
  const [savedToNotesToast, setSavedToNotesToast] = useState<string | null>(null);
  const [isSavedToNotesToast, setIsSavedToNotesToast] = useState<boolean>(false);

  // Checkbox state in edit modal (Stage 3)
  const [saveCopyToNotes, setSaveCopyToNotes] = useState<boolean>(false);

  // Horizontal day selector scroll container and button refs
  const daysContainerRef = useRef<HTMLDivElement>(null);
  const dayButtonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  // Mouse drag-to-scroll state for desktop ribbon scrolling
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  // AI Venue Adaptation loading state
  const [isAdaptingVenue, setIsAdaptingVenue] = useState(false);
  const [venueAdaptMessage, setVenueAdaptMessage] = useState<string | null>(null);

  // AI Generation Modal state
  const [showAiModal, setShowAiModal] = useState(false);
  const defaultFocus =
    profile.target_muscle_focus ||
    profile.workout_plan?.focus ||
    (profile.gender === 'female' ? 'Ягодицы и рельеф' : 'Базовая сила и грудь');
  const [selectedFocus, setSelectedFocus] = useState<string>(defaultFocus);
  const [selectedVenue, setSelectedVenue] = useState<'home' | 'outdoor' | 'gym'>(
    profile.workout_venue || 'gym',
  );

  // Auto-scroll active day into view when activeDayName changes
  useEffect(() => {
    const activeBtn = dayButtonRefs.current[activeDayName];
    if (activeBtn && daysContainerRef.current) {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeDayName]);

  // Synchronize active day when calendar date selectedDate changes
  useEffect(() => {
    const dayFromSelected = getDayNameFromDate(selectedDate);
    if (dayFromSelected && dayFromSelected !== activeDayName) {
      setActiveDayName(dayFromSelected);
      setIsEditing(false);
      const targetW = workoutPlan.schedule.find((w) => w.day.toLowerCase() === dayFromSelected.toLowerCase());
      if (targetW) {
        setEditWorkoutName(targetW.workout_name);
        setEditWorkoutType(targetW.type || 'rest');
        setEditCalories(targetW.estimated_calories_burn || 0);
        setEditExercises(targetW.exercises || []);
      }
    }
  }, [selectedDate]);

  const formatDayInAccusative = (dayName: string) => {
    const d = dayName.toLowerCase();
    if (d === 'понедельник') return 'в понедельник';
    if (d === 'вторник') return 'во вторник';
    if (d === 'среда') return 'в среду';
    if (d === 'четверг') return 'в четверг';
    if (d === 'пятница') return 'в пятницу';
    if (d === 'суббота') return 'в субботу';
    if (d === 'воскресенье') return 'в воскресенье';
    return `в ${d}`;
  };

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
  const activeWorkout: DailyWorkout = workoutPlan.schedule.find(
    (w) => w.day.toLowerCase() === activeDayName.toLowerCase(),
  ) || {
    day: activeDayName,
    workout_name: 'День отдыха',
    type: 'rest',
    estimated_calories_burn: 0,
    exercises: [],
  };

  // State for modal / inline editing
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editWorkoutName, setEditWorkoutName] = useState<string>(activeWorkout.workout_name);
  const [editWorkoutType, setEditWorkoutType] = useState<DailyWorkout['type']>(activeWorkout.type || 'rest');
  const [editCalories, setEditCalories] = useState<number>(activeWorkout.estimated_calories_burn || 0);
  const [editExercises, setEditExercises] = useState<ExerciseItem[]>(activeWorkout.exercises || []);

  // Exercise completion state (synced with WorkoutContext)
  const [localCompletedExercises, setLocalCompletedExercises] = useState<Record<string, boolean>>({});
  const completedExercises = workoutContext?.completedExercises || localCompletedExercises;
  const toggleExerciseCheck = (exName: string) => {
    if (workoutContext?.toggleExerciseCheck) {
      workoutContext.toggleExerciseCheck(exName);
    } else {
      setLocalCompletedExercises((prev) => ({
        ...prev,
        [exName]: !prev[exName],
      }));
    }
  };

  // When active day changes, update edit form states and sync global selectedDate
  const handleSelectDay = (dayName: string) => {
    setActiveDayName(dayName);
    setIsEditing(false);
    const targetDateStr = getDateForDayName(selectedDate, dayName);
    if (targetDateStr !== selectedDate) {
      onSelectDate(targetDateStr);
    }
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
    setSaveCopyToNotes(false);
    setIsEditing(true);
  };

  // Format workout data as clear markdown/text note content (Stage 2)
  const formatWorkoutToNoteContent = (workout: DailyWorkout): string => {
    const lines: string[] = [];
    const typeMap: Record<string, string> = {
      strength: 'Силовая',
      cardio: 'Кардио',
      hiit: 'HIIT',
      flexibility: 'Растяжка / Зарядка',
      rest: 'Выходной / Отдых',
    };
    lines.push(`🎯 Тип: ${typeMap[workout.type || 'strength'] || workout.type}`);
    if (workout.estimated_calories_burn) {
      lines.push(`🔥 Расход: ~${workout.estimated_calories_burn} ккал`);
    }
    if (workout.duration_minutes) {
      lines.push(`⏱ Длительность: ~${workout.duration_minutes} мин`);
    }
    if (workout.venue) {
      const vText =
        workout.venue === 'home' ? 'Дома 🏠' : workout.venue === 'outdoor' ? 'На улице 🌳' : 'В зале 🏋️';
      lines.push(`📍 Локация: ${vText}`);
    }
    if (workout.notes) {
      lines.push(`💡 Совет: ${workout.notes}`);
    }
    if (workout.exercises && workout.exercises.length > 0) {
      lines.push(`\n📋 Список упражнений (${workout.exercises.length}):`);
      workout.exercises.forEach((ex, i) => {
        const wKg = ex.weight_kg ? ` (${ex.weight_kg} кг)` : '';
        const notes = ex.notes ? ` — ${ex.notes}` : '';
        lines.push(`${i + 1}. ${ex.name}: ${ex.sets} подх. × ${ex.reps}${wKg}${notes}`);
      });
    }
    return lines.join('\n');
  };

  // Helper to save any workout template to notes (Stage 2 & 3)
  const saveWorkoutAsNote = (workout: DailyWorkout, dayLabel: string): boolean => {
    const formattedContent = formatWorkoutToNoteContent(workout);
    const title = `Шаблон: ${workout.workout_name} (${dayLabel})`;

    const currentNotes = notes && notes.length > 0 ? notes : loadNotes(currentUserEmail);
    const isDuplicate = currentNotes.some(
      (n) =>
        n.title.trim().toLowerCase() === title.trim().toLowerCase() &&
        n.content.trim() === formattedContent.trim(),
    );

    if (isDuplicate) {
      setSavedToNotesToast('⚠️ Этот шаблон уже сохранен в ваших заметках');
      setTimeout(() => setSavedToNotesToast(null), 2500);
      return false;
    }

    const newNote: NoteItem = {
      id: `note_workout_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title,
      content: formattedContent,
      created_at: new Date().toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      category: 'workout',
      tags: ['Тренировка', 'Шаблон', dayLabel],
    };

    const updated = [newNote, ...currentNotes];
    if (onSaveNotes) {
      onSaveNotes(updated);
    } else {
      saveNotes(updated, currentUserEmail);
    }

    setIsSavedToNotesToast(true);
    setSavedToNotesToast('⭐️ Тренировка сохранена в Заметки!');
    setTimeout(() => {
      setIsSavedToNotesToast(false);
      setSavedToNotesToast(null);
    }, 3000);
    return true;
  };

  // Quick save active workout to notes handler (Stage 2)
  const handleSaveActiveWorkoutToNotes = () => {
    saveWorkoutAsNote(activeWorkout, activeDayName);
  };

  // Toggle Rest vs Workout for the active day directly
  const handleToggleRestDay = () => {
    const isCurrentlyRest =
      activeWorkout.type === 'rest' || activeWorkout.workout_name.toLowerCase().includes('выходной');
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
            { name: 'Планка', sets: 3, reps: '45 сек' },
          ]
        : [{ name: 'Легкая растяжка и отдых', sets: 1, reps: '15 мин' }],
    });
  };

  // Save edited workout for active day (Stage 3)
  const handleSaveEdit = () => {
    const currentVenue = (activeWorkout.venue || profile.workout_venue || 'gym') as
      'home' | 'outdoor' | 'gym';
    const editedWorkout: DailyWorkout = {
      day: activeDayName,
      workout_name: editWorkoutName,
      type: editWorkoutType,
      estimated_calories_burn: editCalories,
      exercises: editExercises,
      venue: currentVenue,
    };

    updateScheduleForDay(activeDayName, editedWorkout);

    // Also update cached workout for active day & venue
    const dayKey = activeDayName.toLowerCase();
    setWorkoutCache((prev) => ({
      ...prev,
      [dayKey]: {
        ...(prev[dayKey] || {}),
        [currentVenue]: editedWorkout,
      },
    }));

    // If checkbox "Сохранить копию в заметки" was selected, save template into notes
    if (saveCopyToNotes) {
      saveWorkoutAsNote(editedWorkout, activeDayName);
      setSaveCopyToNotes(false);
    }

    setIsEditing(false);
  };

  // Helper to update schedule in profile & persist
  const updateScheduleForDay = (dayName: string, updatedWorkout: Partial<DailyWorkout>) => {
    if (workoutContext?.updateScheduleForDay) {
      workoutContext.updateScheduleForDay(dayName, updatedWorkout);
      return;
    }

    const existingSchedule = [...workoutPlan.schedule];
    const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === dayName.toLowerCase());

    if (dayIndex >= 0) {
      existingSchedule[dayIndex] = {
        ...existingSchedule[dayIndex],
        ...updatedWorkout,
      };
    } else {
      existingSchedule.push({
        day: dayName,
        workout_name: updatedWorkout.workout_name || 'Тренировка',
        type: updatedWorkout.type || 'strength',
        estimated_calories_burn: updatedWorkout.estimated_calories_burn || 200,
        exercises: updatedWorkout.exercises || [],
      });
    }

    const updatedPlan: WorkoutPlan = {
      ...workoutPlan,
      schedule: existingSchedule,
    };

    const updatedProfile: UserProfile = {
      ...profile,
      workout_plan: updatedPlan,
    };

    onSaveProfile(updatedProfile);
  };

  // Local venue change fallback
  const handleSelectVenueLocal = (venue: 'home' | 'outdoor' | 'gym') => {
    const adapted = adaptWorkoutForVenue(activeWorkout, venue);
    const existingSchedule = [...workoutPlan.schedule];
    const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === activeDayName.toLowerCase());

    if (dayIndex >= 0) {
      existingSchedule[dayIndex] = {
        ...existingSchedule[dayIndex],
        ...adapted,
        venue,
      };
    } else {
      existingSchedule.push({
        day: activeDayName,
        workout_name: adapted.workout_name || 'Тренировка',
        type: adapted.type || 'strength',
        estimated_calories_burn: adapted.estimated_calories_burn || 200,
        exercises: adapted.exercises || [],
        venue,
      });
    }

    const updatedPlan: WorkoutPlan = {
      ...workoutPlan,
      schedule: existingSchedule,
    };

    const updatedProfile: UserProfile = {
      ...profile,
      workout_venue: venue,
      workout_plan: updatedPlan,
    };

    onSaveProfile(updatedProfile);
  };

  // Targeted AI Venue Adaptation for Active Day with Caching (Stage 1)
  const handleAiAdaptVenue = async (targetVenue: 'home' | 'outdoor' | 'gym') => {
    const dayKey = activeDayName.toLowerCase();
    const venueLabel = targetVenue === 'home' ? 'Дома' : targetVenue === 'outdoor' ? 'На улице' : 'В зале';

    // 1. Check if workout for this day and venue is already cached (Stage 1)
    const cachedWorkout = workoutCache[dayKey]?.[targetVenue];
    if (cachedWorkout) {
      const existingSchedule = [...workoutPlan.schedule];
      const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === dayKey);

      if (dayIndex >= 0) {
        existingSchedule[dayIndex] = {
          ...existingSchedule[dayIndex],
          ...cachedWorkout,
          venue: targetVenue,
        };
      } else {
        existingSchedule.push({
          ...cachedWorkout,
          day: activeDayName,
          venue: targetVenue,
        });
      }

      const updatedPlan: WorkoutPlan = {
        ...workoutPlan,
        schedule: existingSchedule,
      };

      const updatedProfile: UserProfile = {
        ...profile,
        workout_venue: targetVenue,
        workout_plan: updatedPlan,
      };

      onSaveProfile(updatedProfile);
      setEditWorkoutName(cachedWorkout.workout_name);
      setEditWorkoutType(cachedWorkout.type || 'strength');
      setEditCalories(cachedWorkout.estimated_calories_burn || 200);
      setEditExercises(cachedWorkout.exercises || []);

      setVenueAdaptMessage(`⚡ Мгновенно загружено из кэша (${venueLabel})`);
      setTimeout(() => setVenueAdaptMessage(null), 2500);
      return;
    }

    // 2. Not cached: Request AI adaptation from server
    setIsAdaptingVenue(true);
    setVenueAdaptMessage(
      `ИИ адаптирует тренировку под ${targetVenue === 'home' ? 'домашние условия' : targetVenue === 'outdoor' ? 'улицу / турники' : 'тренажерный зал'}...`,
    );

    try {
      const res = await apiFetch('/api/gemini/adapt-workout-venue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          day: activeDayName,
          currentWorkout: activeWorkout,
          targetVenue,
          gender: profile.gender,
          goal: profile.goal,
          activity_level: profile.activity_level,
          focus: profile.target_muscle_focus || profile.workout_plan?.focus,
        }),
      });

      if (!res.ok) {
        throw new Error('Ошибка связи с сервером');
      }

      const adapted: DailyWorkout = await res.json();

      const existingSchedule = [...workoutPlan.schedule];
      const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === activeDayName.toLowerCase());

      const fullAdaptedWorkout: DailyWorkout = {
        ...(dayIndex >= 0 ? existingSchedule[dayIndex] : {}),
        day: activeDayName,
        workout_name: adapted.workout_name || activeWorkout.workout_name,
        type: adapted.type || activeWorkout.type,
        estimated_calories_burn: adapted.estimated_calories_burn || activeWorkout.estimated_calories_burn,
        exercises: adapted.exercises || activeWorkout.exercises,
        notes: adapted.notes,
        duration_minutes: adapted.duration_minutes,
        venue: targetVenue,
      };

      if (dayIndex >= 0) {
        existingSchedule[dayIndex] = fullAdaptedWorkout;
      } else {
        existingSchedule.push(fullAdaptedWorkout);
      }

      // Save to memory cache for instantaneous subsequent switching (Stage 1)
      setWorkoutCache((prev) => ({
        ...prev,
        [dayKey]: {
          ...(prev[dayKey] || {}),
          [targetVenue]: fullAdaptedWorkout,
        },
      }));

      const updatedPlan: WorkoutPlan = {
        ...workoutPlan,
        schedule: existingSchedule,
      };

      const updatedProfile: UserProfile = {
        ...profile,
        workout_venue: targetVenue,
        workout_plan: updatedPlan,
      };

      onSaveProfile(updatedProfile);
      setEditWorkoutName(fullAdaptedWorkout.workout_name);
      setEditWorkoutType(fullAdaptedWorkout.type || 'strength');
      setEditCalories(fullAdaptedWorkout.estimated_calories_burn || 200);
      setEditExercises(fullAdaptedWorkout.exercises || []);

      setVenueAdaptMessage('Упражнения успешно обновлены!');
      setTimeout(() => setVenueAdaptMessage(null), 3000);
    } catch (e) {
      console.warn('AI venue adapt error, using fallback:', e);
      handleSelectVenueLocal(targetVenue);
      setVenueAdaptMessage(null);
    } finally {
      setIsAdaptingVenue(false);
    }
  };

  // Reset/Regenerate schedule based on profile activity parameters
  const handleRegenerateFromProfile = () => {
    // Clear workout cache upon full plan reset
    setWorkoutCache({});
    const newPlan = generateScheduleForProfile(profile);
    const updatedProfile: UserProfile = {
      ...profile,
      workout_plan: newPlan,
    };
    onSaveProfile(updatedProfile);
  };

  // Add exercise to edit form
  const handleAddExercise = () => {
    setEditExercises([...editExercises, { name: 'Новое упражнение', sets: 3, reps: '12 повторений' }]);
  };

  const handleRemoveExercise = (index: number) => {
    setEditExercises(editExercises.filter((_, i) => i !== index));
  };

  const handleExerciseChange = (index: number, field: keyof ExerciseItem, value: any) => {
    const updated = [...editExercises];
    updated[index] = { ...updated[index], [field]: value };
    setEditExercises(updated);
  };

  // Log workout to daily activity
  const handleLogActiveWorkout = () => {
    onLogWorkout(
      activeWorkout.workout_name,
      activeWorkout.estimated_calories_burn || 200,
      activeWorkout.duration_minutes || 35,
    );
  };

  // Count workout days vs rest days
  const workoutCount = workoutPlan.schedule.filter(
    (w) => w.type !== 'rest' && !w.workout_name.toLowerCase().includes('выходной'),
  ).length;
  const restCount = 7 - workoutCount;

  const isRestDay =
    activeWorkout.type === 'rest' || activeWorkout.workout_name.toLowerCase().includes('выходной');
  const currentActiveVenue = (activeWorkout.venue || profile.workout_venue || 'gym') as
    'home' | 'outdoor' | 'gym';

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

  // Available Muscle Focus options
  const femaleFocusOptions = [
    'Ягодицы и рельеф (акцент 50%)',
    'Стройные ноги и талия',
    'Плоский живот и кор',
    'Фуллбоди (все тело)',
    'Спина и осанка',
  ];

  const maleFocusOptions = [
    'Базовая сила и грудь (акцент 50%)',
    'Широкая спина и плечи',
    'Руки и дельты',
    'Фуллбоди (все тело)',
    'Пресс и жиросжигание',
  ];

  const focusOptions = profile.gender === 'female' ? femaleFocusOptions : maleFocusOptions;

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
              <h2 className="text-base font-extrabold text-white leading-none">График Тренировок</h2>
              <p className="text-[11px] text-slate-300 mt-0.5">Умный план на неделю с ИИ-тренером</p>
            </div>
          </div>

          <button
            onClick={() => setShowAiModal(true)}
            disabled={isGeneratingAi}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
            title="Сгенерировать индивидуальный ИИ-план"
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
              <span>Режим:</span>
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

          {/* Active Muscle Focus Tag */}
          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-white/10">
            <span className="flex items-center gap-1">
              <Target className="w-3 h-3 text-orange-400" />
              <span>Фокус мышц:</span>
            </span>
            <span className="font-bold text-white bg-white/15 px-2 py-0.5 rounded-md">
              {profile.target_muscle_focus ||
                profile.workout_plan?.focus ||
                (profile.gender === 'female' ? 'Ягодицы' : 'Грудь/Спина')}
            </span>
          </div>

          {/* Sedentary Special Requirement Banner */}
          {profile.activity_level === 'sedentary' && (
            <div className="bg-amber-500/15 border border-amber-400/30 rounded-xl p-2 flex items-start gap-2 text-[11px] text-amber-200 leading-snug">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Сидячий образ жизни:</strong> В ваш график даже в дни отдыха включена обязательная
                легкая 10-минутная разминка и растяжка спины.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Days of Week Tabs Switcher */}
      <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <span className="text-xs font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-orange-500" />
              <span>Выберите день недели:</span>
              <strong className="text-orange-600 dark:text-orange-400 font-black ml-1 text-xs">
                {activeDayName}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handlePrevDay}
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-0.5"
              title="Предыдущий день"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Пред.</span>
            </button>
            <button
              onClick={handleNextDay}
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-0.5"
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
            const dayWorkout = workoutPlan.schedule.find((w) => w.day.toLowerCase() === day.toLowerCase());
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
                      ? 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'bg-orange-50/80 dark:bg-orange-950/40 text-orange-950 dark:text-orange-200 border-orange-200 dark:border-orange-800/80 hover:bg-orange-100 dark:hover:bg-orange-900/60'
                }`}
              >
                <span
                  className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-slate-900 dark:text-slate-100'}`}
                >
                  {day}
                </span>
                <span
                  className={`text-[10px] font-bold ${isSelected ? 'text-orange-100' : isDayRest ? 'text-sky-600 dark:text-sky-400' : 'text-orange-600 dark:text-orange-400'}`}
                >
                  {isDayRest ? '😴 Выходной' : '🏋️ Тренировка'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Day Workout Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-lg border border-slate-200 dark:border-slate-800 space-y-4 relative text-slate-900 dark:text-slate-100">
        {/* Status Badge & Workout Title */}
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3.5 space-y-2">
          {/* Top Row: Status badge on Left, "В заметки" and Edit on Right */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-xs font-black px-2.5 py-1 rounded-full border whitespace-nowrap inline-flex items-center shrink-0 ${
                isRestDay
                  ? 'bg-sky-50 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              }`}
            >
              {isRestDay ? '😴 ВЫХОДНОЙ ДЕНЬ' : '🏋️‍♂️ ТРЕНИРОВОЧНЫЙ ДЕНЬ'}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Quick Save to Notes Button in the Top-Right Corner */}
              <button
                onClick={handleSaveActiveWorkoutToNotes}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all flex items-center gap-1.5 shadow-xs active:scale-95 whitespace-nowrap ${
                  isSavedToNotesToast
                    ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/90 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                }`}
                title="Сохранить эту тренировку в Заметки как шаблон"
              >
                {isSavedToNotesToast ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Сохранено!</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20 shrink-0" />
                    <span>В заметки</span>
                  </>
                )}
              </button>

              <button
                onClick={handleStartEdit}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700 transition-all shrink-0"
                title="Редактировать график на этот день"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Main Title Row & Toggle Rest/Workout Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 leading-snug break-words flex-1">
              {activeWorkout.workout_name}
            </h3>

            <button
              onClick={handleToggleRestDay}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all self-start sm:self-auto shrink-0 whitespace-nowrap shadow-xs ${
                isRestDay
                  ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  : 'bg-sky-50 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60'
              }`}
              title="Переключить между днем тренировки и выходным"
            >
              {isRestDay ? '+ Сделать тренировкой' : 'Сделать выходным'}
            </button>
          </div>
        </div>

        {/* Global Toast for Notes Save Feedback */}
        {savedToNotesToast && (
          <div className="bg-amber-500/15 border border-amber-500/30 rounded-2xl p-2.5 text-xs text-amber-800 dark:text-amber-200 font-bold flex items-center justify-between animate-in fade-in slide-in-from-top-1">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>{savedToNotesToast}</span>
            </span>
            <button
              onClick={() => setSavedToNotesToast(null)}
              className="text-amber-600 dark:text-amber-400 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Venue Location Selector (Home, Outdoor, Gym) */}
        {!isRestDay && (
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-orange-500" />
                <span>Где вы будете заниматься {formatDayInAccusative(activeDayName)}?</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'home', label: 'Дома', icon: '🏠' },
                { id: 'outdoor', label: 'На улице', icon: '🌳' },
                { id: 'gym', label: 'В зале', icon: '🏋️' },
              ].map((v) => {
                const isSelected = currentActiveVenue === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      if (currentActiveVenue !== v.id) {
                        handleAiAdaptVenue(v.id as 'home' | 'outdoor' | 'gym');
                      }
                    }}
                    disabled={isAdaptingVenue}
                    className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all border ${
                      isSelected
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-500 shadow-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{v.icon}</span>
                    <span>{v.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Targeted AI Adaptation Trigger Button */}
            <button
              type="button"
              onClick={() => handleAiAdaptVenue(currentActiveVenue)}
              disabled={isAdaptingVenue}
              className="w-full py-2 px-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm disabled:opacity-60"
            >
              {isAdaptingVenue ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>
                {isAdaptingVenue ? 'ИИ подбирает упражнения...' : 'Поменять упражнения под место проведения'}
              </span>
            </button>

            {venueAdaptMessage && (
              <p className="text-[11px] text-center font-bold text-amber-600 dark:text-amber-400 animate-pulse">
                {venueAdaptMessage}
              </p>
            )}
          </div>
        )}

        {/* Inline Edit Form Modal / Panel (Stage 3) */}
        {isEditing ? (
          <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                <span>Редактировать график на {activeDayName}</span>
              </h4>
              <button
                onClick={() => setIsEditing(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <label className="font-bold text-slate-600 dark:text-slate-300 block mb-0.5">
                  Название тренировки
                </label>
                <input
                  type="text"
                  value={editWorkoutName}
                  onChange={(e) => setEditWorkoutName(e.target.value)}
                  className="w-full p-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-0.5">Тип</label>
                  <select
                    value={editWorkoutType}
                    onChange={(e) => setEditWorkoutType(e.target.value as any)}
                    className="w-full p-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="strength">Силовая</option>
                    <option value="cardio">Кардио</option>
                    <option value="flexibility">Растяжка / Зарядка</option>
                    <option value="hiit">HIIT</option>
                    <option value="rest">Выходной (Отдых)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-0.5">
                    Расход (ккал)
                  </label>
                  <input
                    type="number"
                    value={editCalories}
                    onChange={(e) => setEditCalories(parseInt(e.target.value, 10) || 0)}
                    className="w-full p-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Exercises Editor List */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Список упражнений</span>
                  <button
                    onClick={handleAddExercise}
                    className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:text-orange-700 flex items-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Добавить</span>
                  </button>
                </div>

                {editExercises.map((ex, idx) => (
                  <div
                    key={idx}
                    className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Название упражнения"
                        value={ex.name}
                        onChange={(e) => handleExerciseChange(idx, 'name', e.target.value)}
                        className="w-full p-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-semibold text-xs"
                      />
                      <button
                        onClick={() => handleRemoveExercise(idx)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg shrink-0"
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
                          className="w-full p-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">
                          Повторения / Время
                        </span>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) => handleExerciseChange(idx, 'reps', e.target.value)}
                          className="w-full p-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Stage 3: Save to Notes Checkbox */}
              <div
                onClick={() => setSaveCopyToNotes(!saveCopyToNotes)}
                className="bg-amber-50/70 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200/70 dark:border-amber-800/60 flex items-center justify-between text-xs cursor-pointer select-none transition-colors hover:bg-amber-100/70 dark:hover:bg-amber-900/50"
              >
                <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-900 dark:text-amber-200 text-xs">
                  <input
                    type="checkbox"
                    checked={saveCopyToNotes}
                    onChange={(e) => setSaveCopyToNotes(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 accent-amber-500 cursor-pointer"
                  />
                  <span>Сохранить копию в заметки (шаблоны)</span>
                </label>
                <Bookmark className="w-3.5 h-3.5 text-amber-500 opacity-80" />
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
                  className="px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs"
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
              <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-700/80 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Оценка расхода</span>
                  <strong className="text-slate-800 dark:text-slate-100 text-xs font-black">
                    ~{activeWorkout.estimated_calories_burn || 0} ккал
                  </strong>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-700/80 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">Длительность</span>
                  <strong className="text-slate-800 dark:text-slate-100 text-xs font-black">
                    {activeWorkout.duration_minutes
                      ? `${activeWorkout.duration_minutes} мин`
                      : isRestDay
                        ? '10-15 мин'
                        : '35-45 мин'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Daily Coach Note if present */}
            {activeWorkout.notes && (
              <div className="bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 p-2.5 rounded-2xl flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong>Совет тренера:</strong> {activeWorkout.notes}
                </span>
              </div>
            )}

            {/* Exercises List */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-between">
                <span>План упражнений на этот день ({activeWorkout.exercises?.length || 0})</span>
                <span className="text-[10px] text-slate-400 font-normal">Отмечайте выполненное</span>
              </h4>

              {!activeWorkout.exercises || activeWorkout.exercises.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs">
                  <Coffee className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  <p className="font-semibold">В этот день у вас запланирован отдых!</p>
                  <p className="text-[11px] text-slate-400">
                    Нажмите «+ Сделать тренировкой», чтобы добавить активность.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeWorkout.exercises.map((ex, i) => {
                    const isChecked = Boolean(completedExercises[ex.name]);
                    return (
                      <div
                        key={i}
                        onClick={() => toggleExerciseCheck(ex.name)}
                        className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-1.5 ${
                          isChecked
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                            : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-700/80 border-slate-100 dark:border-slate-700/80 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                                isChecked
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700'
                              }`}
                            >
                              {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>

                            <div>
                              <span
                                className={`text-xs font-bold block leading-snug ${
                                  isChecked
                                    ? 'line-through text-emerald-800 dark:text-emerald-300'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {ex.name}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                                {ex.sets} подх. × {ex.reps}
                                {ex.weight_kg ? ` (${ex.weight_kg} кг)` : ''}
                              </span>
                            </div>
                          </div>

                          {isChecked && (
                            <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 shrink-0">
                              Готово
                            </span>
                          )}
                        </div>

                        {/* Exercise Specific Note / Technique Tip */}
                        {ex.notes && (
                          <div className="ml-7 text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20 flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-500" />
                            <span>{ex.notes}</span>
                          </div>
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
                onClick={handleLogActiveWorkout}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] text-white font-black text-xs rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 mt-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Записать {activeWorkout.workout_name} в дневник</span>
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

      {/* AI Generator Settings Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-orange-500/20 text-orange-500 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">ИИ-Генератор Тренировок</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Персональный тренер CalZen AI
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAiModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Target Focus Selection */}
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Акцент мышечной группы (50% объема)
                </label>
                <div className="space-y-1.5">
                  {focusOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedFocus(opt)}
                      className={`w-full p-2.5 rounded-xl text-left font-bold transition-all border flex items-center justify-between text-xs ${
                        selectedFocus === opt
                          ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{opt}</span>
                      {selectedFocus === opt && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Main Venue Selection */}
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Основное место тренировок
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'gym', label: 'В зале', icon: '🏋️' },
                    { id: 'home', label: 'Дома', icon: '🏠' },
                    { id: 'outdoor', label: 'На улице', icon: '🌳' },
                  ].map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVenue(v.id as any)}
                      className={`py-2 rounded-xl text-xs font-bold border flex flex-col items-center gap-0.5 transition-all ${
                        selectedVenue === v.id
                          ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="text-sm">{v.icon}</span>
                      <span>{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Context Notice */}
              <div className="bg-slate-100 dark:bg-slate-800 p-2.5 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <div className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">
                  <Zap className="w-3 h-3 text-orange-500" />
                  <span>Правила тренера CalZen:</span>
                </div>
                <p>• Никаких одинаковых тренировок подряд.</p>
                <p>• В дни отдыха — восстановление и легкая растяжка.</p>
                <p>• Упражнения строго подобраны под ваш инвентарь.</p>
              </div>

              {/* Generate Action Button */}
              <button
                onClick={() => {
                  setShowAiModal(false);
                  onGenerateAiPlan(profile, selectedVenue, selectedFocus);
                }}
                disabled={isGeneratingAi}
                className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>Сгенерировать индивидуальный ИИ-план</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
