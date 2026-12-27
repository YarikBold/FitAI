import { useEffect, useCallback, useRef } from 'react';
import {
  registerServiceWorker,
  checkAndTriggerFoodReminder,
  checkAndTriggerWaterReminder,
  checkAndTriggerStepsReminder,
  checkAndTriggerReactivation,
  getNotificationPermission,
  sendNotification,
} from '../lib/notifications';
import {
  NotificationCategory,
  NOTIFICATION_TEMPLATES,
  getRandomTemplate,
} from '../lib/notificationTemplates';
import { MealLog } from '../types';

export interface UseNotificationSchedulerProps {
  foodLogs?: MealLog[];
  waterMlToday?: number;
  stepsToday?: number;
  userEmail?: string;
}

export function useNotificationScheduler({
  foodLogs = [],
  waterMlToday = 0,
  stepsToday = 0,
  userEmail,
}: UseNotificationSchedulerProps = {}) {
  // Auto-register service worker on mount
  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Track when meals are logged to know the exact time of the last meal
  const prevFoodLogsLength = useRef(foodLogs.length);
  useEffect(() => {
    if (foodLogs.length > prevFoodLogsLength.current) {
      localStorage.setItem('last_meal_log_timestamp', Date.now().toString());
    }
    prevFoodLogsLength.current = foodLogs.length;
  }, [foodLogs]);

  // Helper to trigger a randomized category notification on demand
  const triggerNotification = useCallback((category: NotificationCategory) => {
    return sendNotification(category);
  }, []);

  // Helper for workout rest timer finish
  const triggerRestCompleted = useCallback(() => {
    return sendNotification('workout_rest');
  }, []);

  // Helper for fasting goal reached (window opens)
  const triggerFastingGoalReached = useCallback(() => {
    return sendNotification('fasting_open');
  }, []);

  // Helper for fasting period start (window closes)
  const triggerFastingStarted = useCallback(() => {
    return sendNotification('fasting_closed');
  }, []);

  // Helper to schedule notification via Service Worker timer (for background tabs / PWA)
  const scheduleBackgroundTimer = useCallback(
    (seconds: number, category: NotificationCategory = 'workout_rest') => {
      if (
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        navigator.serviceWorker.controller
      ) {
        navigator.serviceWorker.controller.postMessage({
          type: 'SCHEDULE_NOTIFICATION',
          category,
          delayMs: seconds * 1000,
        });
      }
    },
    [],
  );

  // Periodic time-based triggers (14:00, 19:00, 21:00, and 48h reactivation)
  useEffect(() => {
    const runTimeBasedChecks = () => {
      const now = new Date();
      const currentHour = now.getHours();

      // Only proceed if notifications are permitted
      if (getNotificationPermission() !== 'granted') {
        return;
      }

      // 1. Daytime Food & Water Reminders: 14:00 and 19:00
      const isAfternoonSlot = currentHour === 14;
      const isEveningSlot = currentHour === 19;

      if (isAfternoonSlot || isEveningSlot) {
        const todayStr = now.toISOString().split('T')[0];
        const todayMealsCount = foodLogs.filter((f) => f.date === todayStr).length;

        checkAndTriggerFoodReminder(todayMealsCount, currentHour);
        checkAndTriggerWaterReminder(waterMlToday, currentHour);
      }

      // 2. Evening Steps Reminder: 21:00
      if (currentHour === 21) {
        checkAndTriggerStepsReminder(stepsToday);
      }

      // 3. Inactivity Reactivation Trigger: 2 days (48 hours) without activity
      const lastActiveStr = localStorage.getItem('last_user_activity_timestamp');
      if (lastActiveStr) {
        const lastActiveTime = parseInt(lastActiveStr, 10);
        if (!isNaN(lastActiveTime)) {
          checkAndTriggerReactivation(lastActiveTime);
        }
      }

      // 4. Active day 5-hour missed meal reminder (09:00 - 21:00)
      if (currentHour >= 9 && currentHour <= 21) {
        const todayStr = now.toISOString().split('T')[0];
        const todayMealsCount = foodLogs.filter((f) => f.date === todayStr).length;

        let lastMealTime = 0;
        const lastMealStr = localStorage.getItem('last_meal_log_timestamp');

        if (todayMealsCount === 0) {
          // No meals today yet. Measure time from 09:00 today.
          const morningStart = new Date(now);
          morningStart.setHours(9, 0, 0, 0);
          lastMealTime = morningStart.getTime();
        } else if (lastMealStr) {
          lastMealTime = parseInt(lastMealStr, 10);
        } else {
          // Has meals today but no local timestamp yet (first load). Set it to now to start counting.
          lastMealTime = now.getTime();
          localStorage.setItem('last_meal_log_timestamp', lastMealTime.toString());
        }

        const hoursSinceLastMeal = (now.getTime() - lastMealTime) / (1000 * 60 * 60);

        if (hoursSinceLastMeal >= 5) {
          const lastReminderStr = localStorage.getItem('last_5h_food_reminder_time');
          const lastReminderTime = lastReminderStr ? parseInt(lastReminderStr, 10) : 0;

          // Only send this reminder once every 5 hours maximum
          if ((now.getTime() - lastReminderTime) / (1000 * 60 * 60) >= 5) {
            sendNotification('food', { skipTelegram: false }).catch((err) => console.warn(err));
            localStorage.setItem('last_5h_food_reminder_time', now.getTime().toString());
          }
        }
      }
    };

    // Update last activity heartbeat
    localStorage.setItem('last_user_activity_timestamp', Date.now().toString());

    // Run initial check after mounting
    const initialTimer = setTimeout(runTimeBasedChecks, 2000);

    // Schedule check interval every 5 minutes
    const interval = setInterval(runTimeBasedChecks, 5 * 60 * 1000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [foodLogs, waterMlToday, stepsToday, userEmail]);

  return {
    templates: NOTIFICATION_TEMPLATES,
    getRandomTemplate,
    triggerNotification,
    triggerRestCompleted,
    triggerFastingGoalReached,
    triggerFastingStarted,
    scheduleBackgroundTimer,
  };
}
