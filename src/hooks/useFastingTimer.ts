import { useState, useEffect, useCallback, useRef } from 'react';
import { FastingLog, UserProfile } from '../types';
import { loadFastingLogs, saveFastingLogs, loadActiveFastingLog, getUserKeyPrefix } from '../lib/storage';

import { getCorrectedNow, getCorrectedIso, syncServerTime } from '../lib/serverTime';
import { sendNotification } from '../lib/notifications';
import { sendTelegramBotMessage } from '../lib/telegram';

export interface FastingPlanConfig {
  id: string;
  name: string;
  fastingHours: number;
  eatingHours: number;
  description: string;
}

export const FASTING_PLANS: FastingPlanConfig[] = [
  {
    id: '16:8',
    name: '16:8 (Классический)',
    fastingHours: 16,
    eatingHours: 8,
    description: '16 часов голодания, 8 часов окно питания',
  },
  {
    id: '14:10',
    name: '14:10 (Мягкий старт)',
    fastingHours: 14,
    eatingHours: 10,
    description: '14 часов голодания, 10 часов окно питания',
  },
  {
    id: '18:6',
    name: '18:6 (Продвинутый)',
    fastingHours: 18,
    eatingHours: 6,
    description: '18 часов голодания, 6 часов окно питания',
  },
  {
    id: '20:4',
    name: '20:4 (Диета воина)',
    fastingHours: 20,
    eatingHours: 4,
    description: '20 часов голодания, 4 часа окно питания',
  },
];

export function parsePlanHours(planStr?: string): { fastingHours: number; eatingHours: number } {
  if (!planStr) return { fastingHours: 16, eatingHours: 8 };
  const found = FASTING_PLANS.find((p) => p.id === planStr);
  if (found) return { fastingHours: found.fastingHours, eatingHours: found.eatingHours };

  const parts = planStr.split(':').map((p) => parseInt(p.trim(), 10));
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return { fastingHours: parts[0], eatingHours: parts[1] };
  }
  const numericOnly = parseInt(planStr.replace(/\D/g, ''), 10);
  if (!isNaN(numericOnly) && numericOnly >= 1 && numericOnly <= 24) {
    return { fastingHours: numericOnly, eatingHours: Math.max(0, 24 - numericOnly) };
  }
  return { fastingHours: 16, eatingHours: 8 };
}

function safeParseTimeMs(dateVal: any): number {
  if (!dateVal) return getCorrectedNow();
  if (typeof dateVal === 'number') return isNaN(dateVal) ? getCorrectedNow() : dateVal;
  if (dateVal instanceof Date) return isNaN(dateVal.getTime()) ? getCorrectedNow() : dateVal.getTime();
  if (typeof dateVal === 'string') {
    const raw = dateVal.trim();
    // Direct parse
    const directParsed = new Date(raw).getTime();
    if (!isNaN(directParsed)) return directParsed;

    // Handle space formatted date: "2026-08-16 13:14:07"
    const withT = raw.replace(' ', 'T');
    const tParsed = new Date(withT).getTime();
    if (!isNaN(tParsed)) return tParsed;
  }
  return getCorrectedNow();
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function useFastingTimer(
  userEmail?: string,
  profile?: UserProfile,
  onSaveProfileField?: (key: keyof UserProfile, value: any) => void,
) {
  const activeEmail = (userEmail || '').trim().toLowerCase();

  // Optimistic plan state for instantaneous 0ms UI update on single tap
  const [optimisticPlan, setOptimisticPlan] = useState<string>(
    () => profile?.preferred_fasting_plan || '16:8',
  );

  // Keep optimisticPlan synchronized when profile updates externally
  useEffect(() => {
    if (profile?.preferred_fasting_plan && profile.preferred_fasting_plan !== optimisticPlan) {
      setOptimisticPlan(profile.preferred_fasting_plan);
    }
  }, [profile?.preferred_fasting_plan]);

  const currentPlan = optimisticPlan;
  const { fastingHours, eatingHours } = parsePlanHours(currentPlan);

  const [fastingLogs, setFastingLogs] = useState<FastingLog[]>(() => loadFastingLogs(activeEmail));
  const [activeFast, setActiveFast] = useState<FastingLog | null>(() => loadActiveFastingLog(activeEmail));

  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [windowPlan, setWindowPlan] = useState('');
  const [phaseEnd, setPhaseEnd] = useState<number>(0);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [isGoalReached, setIsGoalReached] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>('Готов к старту');
  const [eatingWindowLeftMs, setEatingWindowLeftMs] = useState<number>(0);

  const timerRef = useRef<number | null>(null);
  const notifiedGoalFastIdRef = useRef<string | null>(null);

  // Sync from DB and localStorage on mount / user change / remote update
  const refreshFromStorageAndDb = useCallback(async () => {
    if (!activeEmail) return;

    // Refresh server time offset
    syncServerTime().catch(() => {});

    // 1. Immediate read from local storage
    const localLogs = loadFastingLogs(activeEmail);
    setFastingLogs(localLogs);
    const active = localLogs.find((l) => l.status === 'active') || null;
    setActiveFast(active);
  }, [activeEmail]);

  // Initial and reactive sync
  useEffect(() => {
    refreshFromStorageAndDb();
  }, [refreshFromStorageAndDb]);

  // Cross-device, cross-tab, and visibility change listeners
  useEffect(() => {
    if (!activeEmail) return;

    const handleStorageChange = (e: StorageEvent) => {
      const prefix = getUserKeyPrefix(activeEmail);
      if (e.key === `${prefix}fasting_logs` || e.key === null) {
        const updated = loadFastingLogs(activeEmail);
        setFastingLogs(updated);
        setActiveFast(updated.find((l) => l.status === 'active') || null);
      }
    };

    const handleCustomSyncEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.email && customEvent.detail.email.toLowerCase() !== activeEmail) {
        return;
      }
      if (customEvent.detail?.logs && Array.isArray(customEvent.detail.logs)) {
        setFastingLogs(customEvent.detail.logs);
        setActiveFast(customEvent.detail.logs.find((l: FastingLog) => l.status === 'active') || null);
      } else {
        const updated = loadFastingLogs(activeEmail);
        setFastingLogs(updated);
        setActiveFast(updated.find((l) => l.status === 'active') || null);
      }
    };

    const handlePlanUpdated = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.plan) {
        setOptimisticPlan(customEvent.detail.plan);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshFromStorageAndDb();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('calzen_fasting_updated', handleCustomSyncEvent);
    window.addEventListener('calzen_fasting_plan_updated', handlePlanUpdated);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pageshow', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('calzen_fasting_updated', handleCustomSyncEvent);
      window.removeEventListener('calzen_fasting_plan_updated', handlePlanUpdated);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pageshow', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [activeEmail, refreshFromStorageAndDb]);

  // Tick function running every second based purely on timestamp calculation
  useEffect(() => {
    const tick = () => {
      const now = getCorrectedNow();

      if (activeFast && activeFast.status === 'active') {
        const rawStartTime = safeParseTimeMs(activeFast.start_time);
        const startTime = Math.min(rawStartTime, now);
        const targetHours = Number(activeFast.target_hours) || fastingHours || 16;
        const targetDuration = targetHours * 3600 * 1000;
        const targetEndTime = rawStartTime + targetDuration;

        const elapsed = Math.max(0, now - startTime);
        const isGoal = now >= targetEndTime || elapsed >= targetDuration;

        // Trigger goal completion notification once per active fast
        if (isGoal && activeFast.id && notifiedGoalFastIdRef.current !== activeFast.id) {
          notifiedGoalFastIdRef.current = activeFast.id;
          sendNotification('fasting_open');
        }

        // Exact wall-clock remaining time calculation
        const remaining = isGoal
          ? Math.max(0, now - targetEndTime) // Overtime when goal reached
          : Math.max(0, targetEndTime - now);

        const progress = Math.min(100, Math.max(0, (elapsed / targetDuration) * 100));

        setPhaseEnd(targetEndTime);
        setElapsedMs(elapsed);
        setTimeLeftMs(remaining);
        setProgressPercent(progress);
        setIsGoalReached(isGoal);
        setStatusText('Голодание');
        setEatingWindowLeftMs(0);
      } else {
        // Not actively fasting: check if we are in an eating window from last completed fast
        const lastFinished = fastingLogs
          .filter((l) => (l.status === 'completed' || l.status === 'failed') && l.end_time)
          .sort(
            (a, b) =>
              safeParseTimeMs(b.end_time || b.start_time) - safeParseTimeMs(a.end_time || a.start_time),
          )[0];

        if (lastFinished && lastFinished.end_time) {
          const rawEndTime = safeParseTimeMs(lastFinished.end_time);
          const endTime = Math.min(rawEndTime, now);
          // A new plan applies at the next start. Keep the current window tied to its own session.
          const windowHours = lastFinished.target_hours
            ? Math.max(0, 24 - lastFinished.target_hours)
            : eatingHours;
          const eatingWindowDuration = windowHours * 3600 * 1000;
          const targetEatingEnd = rawEndTime + eatingWindowDuration;
          const elapsedEating = Math.max(0, now - endTime);

          if (now < targetEatingEnd) {
            const remainingEating = Math.max(0, targetEatingEnd - now);
            const progress = Math.min(100, Math.max(0, (elapsedEating / eatingWindowDuration) * 100));

            setWindowPlan(24 - windowHours + ':' + windowHours);
            setPhaseEnd(targetEatingEnd);
            setElapsedMs(elapsedEating);
            setEatingWindowLeftMs(remainingEating);
            setTimeLeftMs(remainingEating);
            setProgressPercent(progress);
            setStatusText('Окно питания');
            setIsGoalReached(false);
            return;
          }
        }

        // Idle state
        setPhaseEnd(0);
        setTimeLeftMs(0);
        setElapsedMs(0);
        setProgressPercent(0);
        setIsGoalReached(false);
        setStatusText('Окно питания');
        setEatingWindowLeftMs(0);
      }
    };

    tick();
    timerRef.current = window.setInterval(tick, 1000);

    const handleOffsetUpdated = () => {
      tick();
    };
    window.addEventListener('calzen_server_time_offset_updated', handleOffsetUpdated);

    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
      }
      window.removeEventListener('calzen_server_time_offset_updated', handleOffsetUpdated);
    };
  }, [activeFast, fastingHours, eatingHours, fastingLogs]);

  // Start Fasting action with Timestamp Architecture
  const startFasting = useCallback(
    async (customHours?: number, customPlan?: string) => {
      const targetPlan = customPlan || currentPlan;
      const hours = customHours || parsePlanHours(targetPlan).fastingHours;
      const nowMs = getCorrectedNow();
      const nowIso = new Date(nowMs).toISOString();
      const endIso = new Date(nowMs + hours * 3600 * 1000).toISOString();

      const newFast: FastingLog = {
        id: 'fast_' + nowMs + '_' + Math.random().toString(36).substring(2, 7),
        user_id: activeEmail,
        start_time: nowIso,
        end_time: endIso,
        target_hours: hours,
        status: 'active',
        fasting_plan: targetPlan,
        created_at: nowIso,
      };

      // Close any previous active fasts
      const cleanedPrevious = fastingLogs.map((l) =>
        l.status === 'active' ? { ...l, status: 'completed' as const, end_time: nowIso } : l,
      );
      const updatedLogs = [newFast, ...cleanedPrevious.filter((l) => l.id !== newFast.id)];
      setFastingLogs(updatedLogs);
      setActiveFast(newFast);
      saveFastingLogs(updatedLogs, activeEmail);

      // Trigger start fasting notification
      sendNotification('fasting_closed', { skipTelegram: true });
      sendTelegramBotMessage(
        `⏳ <b>Интервальное голодание запущено!</b>\n\n🎯 План: <b>${targetPlan}</b> (${hours} ч)\n🕒 Окно питания откроется в: <b>${new Date(endIso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</b>\n\nПей больше чистой воды и держи фокус! 💪`,
        'fasting_closed',
      );
    },
    [activeEmail, currentPlan, fastingLogs],
  );

  // End Fasting action
  const endFasting = useCallback(async () => {
    if (!activeFast) return;

    const nowIso = getCorrectedIso();
    const startTimeMs = safeParseTimeMs(activeFast.start_time);
    const elapsedHours = Math.max(0, getCorrectedNow() - startTimeMs) / (3600 * 1000);
    const targetHours = activeFast.target_hours || fastingHours;
    const isCompleted = elapsedHours >= targetHours;
    const finalStatus: 'completed' | 'failed' = isCompleted ? 'completed' : 'failed';

    const closedFast: FastingLog = {
      ...activeFast,
      end_time: nowIso,
      status: finalStatus,
    };

    const updatedLogs = fastingLogs.map((l) =>
      l.id === activeFast.id || l.status === 'active' ? { ...l, end_time: nowIso, status: finalStatus } : l,
    );
    if (!updatedLogs.some((l) => l.id === activeFast.id)) {
      updatedLogs.unshift(closedFast);
    }

    setFastingLogs(updatedLogs);
    setActiveFast(null);
    saveFastingLogs(updatedLogs, activeEmail);
    if (notifiedGoalFastIdRef.current !== activeFast.id) sendNotification('fasting_open');
  }, [activeFast, activeEmail, fastingHours, fastingLogs]);

  // Delete a fasting log
  const deleteFastingLog = useCallback(
    async (logId: string) => {
      const updatedLogs = fastingLogs.filter((l) => l.id !== logId);
      setFastingLogs(updatedLogs);
      if (activeFast?.id === logId) {
        setActiveFast(null);
      }
      saveFastingLogs(updatedLogs, activeEmail);
    },
    [fastingLogs, activeFast, activeEmail],
  );

  // Instantaneous Optimistic Plan Changer
  const setPreferredPlan = useCallback(
    (planId: string) => {
      const normalizedPlan = planId.trim();
      // 1. Instant optimistic state update in 0ms
      setOptimisticPlan(normalizedPlan);

      // 2. Dispatch window event for instant local components sync
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('calzen_fasting_plan_updated', { detail: { plan: normalizedPlan } }),
        );
      }

      // 3. Update profile field handler if supplied
      if (onSaveProfileField) {
        onSaveProfileField('preferred_fasting_plan', normalizedPlan);
      }
    },
    [onSaveProfileField, activeEmail],
  );

  const formattedTimeLeft = formatDuration(timeLeftMs);
  const formattedElapsed = formatDuration(elapsedMs);

  return {
    isFasting: !!activeFast,
    activeFast,
    fastingLogs,
    currentPlan,
    fastingHours,
    eatingHours,
    windowPlan,
    phaseEnd,
    timeLeftMs,
    elapsedMs,
    eatingWindowLeftMs,
    progressPercent,
    isGoalReached,
    statusText,
    formattedTimeLeft,
    formattedElapsed,
    startFasting,
    endFasting,
    deleteFastingLog,
    refreshFromStorageAndDb,
    setPreferredPlan,
  };
}
