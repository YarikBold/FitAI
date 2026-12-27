import { apiFetch } from '../lib/supabase';
import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { UserProfile, DailyWorkout, WorkoutPlan, WorkoutLog } from '../types';
import {
  getDayNameFromDate,
  getDateForDayName,
  DAYS_OF_WEEK,
  generateScheduleForProfile,
  adaptWorkoutForVenue,
} from '../lib/workoutSchedule';

interface WorkoutContextType {
  // Single source of truth data
  workoutPlan: WorkoutPlan;
  selectedDate: string;
  activeDayName: string;
  activeWorkout: DailyWorkout;
  isGeneratingAi: boolean;
  completedExercises: Record<string, boolean>;

  // Actions
  setActiveDayName: (dayName: string) => void;
  updateActiveWorkout: (updatedFields: Partial<DailyWorkout>) => void;
  updateScheduleForDay: (dayName: string, updatedFields: Partial<DailyWorkout>) => void;
  setWorkoutPlan: (newPlan: WorkoutPlan) => void;
  logWorkoutForActiveDay: (workoutData?: Partial<DailyWorkout> & { duration_minutes?: number }) => void;
  adaptActiveWorkoutVenue: (targetVenue: 'home' | 'outdoor' | 'gym') => Promise<void>;
  regeneratePlanFromProfile: () => void;
  toggleExerciseCheck: (exName: string) => void;
  setCompletedExercises: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

const WorkoutContext = createContext<WorkoutContextType | null>(null);

interface WorkoutProviderProps {
  profile: UserProfile;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onSaveProfile: (updatedProfile: UserProfile) => void;
  onLogWorkout: (workout: Omit<WorkoutLog, 'id'>) => void;
  onGenerateAiPlan: (
    profile: UserProfile,
    venue?: 'home' | 'outdoor' | 'gym',
    focus?: string,
  ) => Promise<void> | void;
  isGeneratingAi: boolean;
  currentUserEmail?: string;
  children: React.ReactNode;
}

export const WorkoutProvider: React.FC<WorkoutProviderProps> = ({
  profile,
  selectedDate,
  onSelectDate,
  onSaveProfile,
  onLogWorkout,
  onGenerateAiPlan,
  isGeneratingAi,
  children,
}) => {
  // Determine current day name from selectedDate
  const currentDayNameFromDate = useMemo(() => getDayNameFromDate(selectedDate), [selectedDate]);
  const [activeDayName, setActiveDayNameState] = useState<string>(currentDayNameFromDate);

  // Exercise completion state (Single Source of Truth across Schedule Tab and Workout Modal)
  const [completedExercises, setCompletedExercises] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(`workout_completed_ex_${selectedDate}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Reload completed exercises when selectedDate changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`workout_completed_ex_${selectedDate}`);
      setCompletedExercises(saved ? JSON.parse(saved) : {});
    } catch {
      setCompletedExercises({});
    }
  }, [selectedDate]);

  // Toggle exercise checkbox with instant persistence
  const toggleExerciseCheck = useCallback(
    (exName: string) => {
      setCompletedExercises((prev) => {
        const updated = {
          ...prev,
          [exName]: !prev[exName],
        };
        try {
          localStorage.setItem(`workout_completed_ex_${selectedDate}`, JSON.stringify(updated));
        } catch (e) {
          console.error('Failed to save exercise state:', e);
        }
        return updated;
      });
    },
    [selectedDate],
  );

  // Sync activeDayName whenever selectedDate changes externally
  useEffect(() => {
    const derivedDay = getDayNameFromDate(selectedDate);
    setActiveDayNameState(derivedDay);
  }, [selectedDate]);

  // Ensure we have a valid workout plan
  const workoutPlan: WorkoutPlan = useMemo(() => {
    if (
      profile.workout_plan &&
      Array.isArray(profile.workout_plan.schedule) &&
      profile.workout_plan.schedule.length > 0
    ) {
      return profile.workout_plan;
    }
    return generateScheduleForProfile(profile);
  }, [profile]);

  // Compute activeWorkout reactively based on activeDayName and workoutPlan.schedule
  const activeWorkout: DailyWorkout = useMemo(() => {
    const found = workoutPlan.schedule.find((w) => w.day.toLowerCase() === activeDayName.toLowerCase());
    if (found) {
      return found;
    }

    // Default fallback
    return {
      day: activeDayName,
      workout_name: 'Персональная тренировка',
      type: 'strength',
      estimated_calories_burn: 300,
      duration_minutes: 45,
      venue: profile.workout_venue || 'gym',
      exercises: [
        { name: 'Приседания', sets: 3, reps: '12-15' },
        { name: 'Отжимания / Жим лежа', sets: 3, reps: '10-12' },
        { name: 'Планка', sets: 3, reps: '45 сек' },
      ],
    };
  }, [workoutPlan.schedule, activeDayName, profile.workout_venue]);

  // Switch active day and sync with selectedDate
  const setActiveDayName = useCallback(
    (dayName: string) => {
      setActiveDayNameState(dayName);
      const targetDateStr = getDateForDayName(selectedDate, dayName);
      if (targetDateStr !== selectedDate) {
        onSelectDate(targetDateStr);
      }
    },
    [selectedDate, onSelectDate],
  );

  // Update schedule for a specific day and persist to DB/LocalStorage optimistically
  const updateScheduleForDay = useCallback(
    (dayName: string, updatedFields: Partial<DailyWorkout>) => {
      const existingSchedule = [...workoutPlan.schedule];
      const dayIndex = existingSchedule.findIndex((w) => w.day.toLowerCase() === dayName.toLowerCase());

      const updatedWorkoutItem: DailyWorkout =
        dayIndex >= 0
          ? { ...existingSchedule[dayIndex], ...updatedFields, day: dayName }
          : {
              day: dayName,
              workout_name: updatedFields.workout_name || 'Тренировка',
              type: updatedFields.type || 'strength',
              estimated_calories_burn: updatedFields.estimated_calories_burn || 250,
              duration_minutes: updatedFields.duration_minutes || 45,
              exercises: updatedFields.exercises || [],
              ...updatedFields,
            };

      if (dayIndex >= 0) {
        existingSchedule[dayIndex] = updatedWorkoutItem;
      } else {
        existingSchedule.push(updatedWorkoutItem);
      }

      const updatedPlan: WorkoutPlan = {
        ...workoutPlan,
        schedule: existingSchedule,
      };

      const updatedProfile: UserProfile = {
        ...profile,
        workout_plan: updatedPlan,
      };

      // Optimistically update and push to Supabase / LocalStorage
      onSaveProfile(updatedProfile);
    },
    [workoutPlan, profile, onSaveProfile],
  );

  // Update currently active workout
  const updateActiveWorkout = useCallback(
    (updatedFields: Partial<DailyWorkout>) => {
      updateScheduleForDay(activeDayName, updatedFields);
    },
    [activeDayName, updateScheduleForDay],
  );

  // Set full workout plan
  const setWorkoutPlan = useCallback(
    (newPlan: WorkoutPlan) => {
      const updatedProfile: UserProfile = {
        ...profile,
        workout_plan: newPlan,
      };
      onSaveProfile(updatedProfile);
    },
    [profile, onSaveProfile],
  );

  // Adapt active workout venue
  const adaptActiveWorkoutVenue = useCallback(
    async (targetVenue: 'home' | 'outdoor' | 'gym') => {
      try {
        const res = await apiFetch('/api/gemini/adapt-workout-venue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentWorkout: activeWorkout,
            day: activeWorkout.day,
            targetVenue,
            gender: profile.gender,
            goal: profile.goal,
          }),
        });

        let adaptedWorkout: DailyWorkout;
        if (res.ok) {
          const data = await res.json();
          adaptedWorkout = {
            ...activeWorkout,
            workout_name: data.workout_name || activeWorkout.workout_name,
            type: data.type || activeWorkout.type,
            estimated_calories_burn: data.estimated_calories_burn || activeWorkout.estimated_calories_burn,
            exercises: data.exercises || activeWorkout.exercises,
            notes: data.notes || activeWorkout.notes,
            duration_minutes: data.duration_minutes || activeWorkout.duration_minutes,
            venue: targetVenue,
          };
        } else {
          adaptedWorkout = adaptWorkoutForVenue(activeWorkout, targetVenue);
        }

        updateScheduleForDay(activeDayName, adaptedWorkout);
      } catch {
        const localAdapted = adaptWorkoutForVenue(activeWorkout, targetVenue);
        updateScheduleForDay(activeDayName, localAdapted);
      }
    },
    [activeWorkout, activeDayName, profile.gender, profile.goal, updateScheduleForDay],
  );

  // Regenerate plan from profile parameters
  const regeneratePlanFromProfile = useCallback(() => {
    const newPlan = generateScheduleForProfile(profile);
    setWorkoutPlan(newPlan);
  }, [profile, setWorkoutPlan]);

  // Log active workout to diary
  const logWorkoutForActiveDay = useCallback(
    (customData?: Partial<DailyWorkout> & { duration_minutes?: number }) => {
      const title = customData?.workout_name || activeWorkout.workout_name || 'Тренировка';
      const calories =
        customData?.estimated_calories_burn !== undefined
          ? customData.estimated_calories_burn
          : activeWorkout.estimated_calories_burn || 300;
      const duration = customData?.duration_minutes || activeWorkout.duration_minutes || 45;

      onLogWorkout({
        date: selectedDate,
        title,
        calories_burned: calories,
        duration_minutes: duration,
        logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      });
    },
    [activeWorkout, selectedDate, onLogWorkout],
  );

  const value = useMemo(
    () => ({
      workoutPlan,
      selectedDate,
      activeDayName,
      activeWorkout,
      isGeneratingAi,
      completedExercises,
      setActiveDayName,
      updateActiveWorkout,
      updateScheduleForDay,
      setWorkoutPlan,
      logWorkoutForActiveDay,
      adaptActiveWorkoutVenue,
      regeneratePlanFromProfile,
      toggleExerciseCheck,
      setCompletedExercises,
    }),
    [
      workoutPlan,
      selectedDate,
      activeDayName,
      activeWorkout,
      isGeneratingAi,
      completedExercises,
      setActiveDayName,
      updateActiveWorkout,
      updateScheduleForDay,
      setWorkoutPlan,
      logWorkoutForActiveDay,
      adaptActiveWorkoutVenue,
      regeneratePlanFromProfile,
      toggleExerciseCheck,
      setCompletedExercises,
    ],
  );

  return <WorkoutContext.Provider value={value}>{children}</WorkoutContext.Provider>;
};

export const useWorkout = (): WorkoutContextType => {
  const context = useContext(WorkoutContext);
  if (!context) {
    throw new Error('useWorkout must be used within a WorkoutProvider');
  }
  return context;
};
