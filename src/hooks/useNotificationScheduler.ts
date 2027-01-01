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
import { currentPlan, telegramEnabled } from '../lib/telegram';
import {
  getLocalDateString,
  getUserKeyPrefix,
  loadMealLogs,
  loadSteps,
  loadWaterIntake,
  safeLocalStorage,
} from '../lib/storage';
import { MealLog } from '../types';

export interface UseNotificationSchedulerProps {
  foodLogs?: MealLog[];
  userEmail?: string;
}

export function useNotificationScheduler({ foodLogs = [], userEmail }: UseNotificationSchedulerProps = {}) {
  const prefix = getUserKeyPrefix(userEmail);
  // Auto-register service worker on mount
  useEffect(() => {
    registerServiceWorker();
  }, []);

  // Track when meals are logged to know the exact time of the last meal
  const previousMeals = useRef(foodLogs);
  useEffect(() => {
    const today = getLocalDateString();
    const todayCount = (logs: MealLog[]) => logs.filter((meal) => meal.date === today).length;
    if (todayCount(foodLogs) > todayCount(previousMeals.current)) {
      safeLocalStorage.setItem(prefix + 'last_meal_log_timestamp', Date.now().toString());
    }
    previousMeals.current = foodLogs;
  }, [foodLogs, prefix]);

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
    let active = true;
    const runTimeBasedChecks = async () => {
      if (!active || document.hidden || currentPlan()) return;
      const now = new Date();
      const currentHour = now.getHours();

      // Only proceed if notifications are permitted
      if (getNotificationPermission() !== 'granted' && !telegramEnabled()) {
        return;
      }

      // 1. Daytime Food & Water Reminders: 14:00 and 19:00
      const isAfternoonSlot = currentHour === 14;
      const isEveningSlot = currentHour === 19;
      // The visible calendar may be on a different week or still open after midnight.
      const todayStr = getLocalDateString(now);
      const todayMealsCount = loadMealLogs(userEmail).filter((meal) => meal.date === todayStr).length;

      if (isAfternoonSlot || isEveningSlot) {
        const sent = await checkAndTriggerFoodReminder(prefix, todayMealsCount, currentHour);
        if (!active) return;
        if (sent) safeLocalStorage.setItem(prefix + 'last_5h_food_reminder_time', String(now.getTime()));
        checkAndTriggerWaterReminder(prefix, loadWaterIntake(todayStr, userEmail), currentHour);
      }

      // 2. Evening Steps Reminder: 21:00
      if (currentHour === 21) {
        checkAndTriggerStepsReminder(prefix, loadSteps(todayStr, userEmail));
      }

      // 3. Inactivity Reactivation Trigger: 2 days (48 hours) without activity
      const lastActiveStr = safeLocalStorage.getItem(prefix + 'last_user_activity_timestamp');
      if (lastActiveStr) {
        const lastActiveTime = parseInt(lastActiveStr, 10);
        if (!isNaN(lastActiveTime)) {
          checkAndTriggerReactivation(prefix, lastActiveTime);
        }
      }

      // 4. Active day 5-hour missed meal reminder (09:00 - 21:00)
      if (currentHour >= 9 && currentHour <= 21 && !isAfternoonSlot && !isEveningSlot) {
        let lastMealTime = 0;
        const lastMealStr = safeLocalStorage.getItem(prefix + 'last_meal_log_timestamp');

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
          safeLocalStorage.setItem(prefix + 'last_meal_log_timestamp', lastMealTime.toString());
        }

        const hoursSinceLastMeal = (now.getTime() - lastMealTime) / (1000 * 60 * 60);

        if (hoursSinceLastMeal >= 5) {
          const lastReminderStr = safeLocalStorage.getItem(prefix + 'last_5h_food_reminder_time');
          const lastReminderTime = lastReminderStr ? parseInt(lastReminderStr, 10) : 0;

          // Only send this reminder once every 5 hours maximum
          if ((now.getTime() - lastReminderTime) / (1000 * 60 * 60) >= 5) {
            if (await sendNotification('food'))
              safeLocalStorage.setItem(prefix + 'last_5h_food_reminder_time', now.getTime().toString());
          }
        }
      }
    };

    // Update last activity heartbeat
    safeLocalStorage.setItem(prefix + 'last_user_activity_timestamp', Date.now().toString());

    // Run initial check after mounting
    const initialTimer = setTimeout(runTimeBasedChecks, 2000);

    // Schedule check interval every 5 minutes
    const interval = setInterval(runTimeBasedChecks, 5 * 60 * 1000);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [userEmail, prefix]);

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
