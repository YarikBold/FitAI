import React, { useState, useEffect, useRef } from 'react';
import {
  BicepsFlexed,
  Play,
  Pause,
  RotateCcw,
  Timer,
  Bell,
  Volume2,
  VolumeX,
  Plus,
  Minus,
} from 'lucide-react';
import { sendNotification } from '../lib/notifications';
import { sendTelegramBotMessage, setRestDue } from '../lib/telegram';

interface WorkoutRestTimerProps {
  initialSeconds?: number;
  onTimeUp?: () => void;
  compact?: boolean;
}

export const WorkoutRestTimer: React.FC<WorkoutRestTimerProps> = ({
  initialSeconds = 60,
  onTimeUp,
  compact = false,
}) => {
  const [totalSeconds, setTotalSeconds] = useState<number>(initialSeconds);
  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showFinishedAlert, setShowFinishedAlert] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Sound chime using Web Audio API for subtle, zero-dependency alert
  const playAlertChime = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;

      // First pleasant tone (F5 - 698Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(698.46, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Second tone (A5 - 880Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.15);
      gain2.gain.setValueAtTime(0.15, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.55);

      // Third tone (C6 - 1046.5Hz)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(1046.5, now + 0.3);
      gain3.gain.setValueAtTime(0.18, now + 0.3);
      gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc3.connect(gain3);
      gain3.connect(ctx.destination);
      osc3.start(now + 0.3);
      osc3.stop(now + 0.8);
    } catch {
      // Audio context might be restricted before user interaction
    }
  };

  // Vibration feedback for mobile devices
  const triggerVibration = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([150, 80, 150]);
      }
    } catch {
      // Ignore vibration error
    }
  };

  const [deliveryFailed, setDeliveryFailed] = useState(false);
  useEffect(() => {
    const fail = () => setDeliveryFailed(true);
    window.addEventListener('fitai-rest-failed', fail);
    return () => window.removeEventListener('fitai-rest-failed', fail);
  }, []);
  const endTimeRef = useRef<number | null>(null);

  // Countdown timer ticker with timestamp-based precision
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    const checkTime = () => {
      if (isActive && endTimeRef.current) {
        const now = Date.now();
        const diff = Math.max(0, Math.ceil((endTimeRef.current - now) / 1000));
        setSecondsLeft(diff);

        if (diff <= 0) {
          setIsActive(false);
          endTimeRef.current = null;
          setShowFinishedAlert(true);
          playAlertChime();
          triggerVibration();
          sendNotification('workout_rest', { skipTelegram: true });
          sendTelegramBotMessage(
            '🔔 <b>Время отдыха вышло!</b>\n\nПора приступать к следующему подходу. Ты справишься! 💪',
            'workout_rest',
          );
          if (onTimeUp) onTimeUp();
        }
      }
    };

    if (isActive) {
      checkTime();
      interval = setInterval(checkTime, 500);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isActive) {
        checkTime();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      if (interval) clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [isActive, soundEnabled, onTimeUp]);

  const handleStartTimer = (seconds?: number) => {
    const timeToSet = seconds !== undefined ? seconds : secondsLeft === 0 ? totalSeconds : secondsLeft;
    if (seconds !== undefined) {
      setTotalSeconds(seconds);
      setSecondsLeft(seconds);
    } else if (secondsLeft === 0) {
      setSecondsLeft(totalSeconds);
    }
    endTimeRef.current = Date.now() + timeToSet * 1000;
    setDeliveryFailed(false);
    setRestDue(endTimeRef.current);
    setShowFinishedAlert(false);
    setIsActive(true);
  };

  const handlePause = () => {
    setRestDue(null);
    setIsActive(false);
    endTimeRef.current = null;
  };

  const handleReset = () => {
    setRestDue(null);
    setIsActive(false);
    endTimeRef.current = null;
    setSecondsLeft(totalSeconds);
    setShowFinishedAlert(false);
  };

  const handleAdjustTime = (delta: number) => {
    const newTime = Math.max(10, Math.min(600, (isActive ? secondsLeft : totalSeconds) + delta));
    if (isActive) {
      setSecondsLeft(newTime);
      endTimeRef.current = Date.now() + newTime * 1000;
      setRestDue(endTimeRef.current);
      if (newTime > totalSeconds) setTotalSeconds(newTime);
    } else {
      setTotalSeconds(newTime);
      setSecondsLeft(newTime);
    }
    setShowFinishedAlert(false);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const presets = [30, 45, 60, 90, 120];
  const progressPercent =
    totalSeconds > 0 ? Math.min(100, Math.max(0, ((totalSeconds - secondsLeft) / totalSeconds) * 100)) : 0;

  return (
    <div className="bg-slate-50 dark:bg-slate-800/90 rounded-2xl p-3.5 border border-slate-200/90 dark:border-slate-700/80 shadow-sm space-y-3">
      {/* Header & Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
              isActive
                ? 'bg-orange-500 text-white animate-pulse'
                : 'bg-orange-100 dark:bg-orange-950/80 text-orange-600 dark:text-orange-400'
            }`}
          >
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Отдых между подходами
            </span>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {isActive ? 'Идет обратный отсчет...' : 'Запустите таймер после сета'}
            </p>
          </div>
        </div>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={`p-1.5 rounded-lg border transition-colors ${
            soundEnabled
              ? 'bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-300 border-orange-200 dark:border-orange-800'
              : 'bg-slate-100 dark:bg-slate-700 text-slate-400 border-slate-200 dark:border-slate-600'
          }`}
          title={soundEnabled ? 'Звук включен' : 'Звук выключен'}
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Timer Display & Main Controls */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900/90 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleAdjustTime(-15)}
            className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold transition-transform active:scale-95"
            title="-15 сек"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="text-center min-w-[70px]">
            <span
              className={`text-2xl font-black font-mono tracking-tight ${
                secondsLeft <= 5 && isActive
                  ? 'text-rose-500 animate-pulse'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatTime(secondsLeft)}
            </span>
          </div>

          <button
            onClick={() => handleAdjustTime(15)}
            className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold transition-transform active:scale-95"
            title="+15 сек"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          {isActive ? (
            <button
              onClick={handlePause}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm transition-transform active:scale-95"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>Пауза</span>
            </button>
          ) : (
            <button
              onClick={() => handleStartTimer()}
              className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm transition-transform active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{secondsLeft === 0 ? 'Заново' : 'Старт'}</span>
            </button>
          )}

          <button
            onClick={handleReset}
            className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors"
            title="Сброс"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            secondsLeft <= 5 && isActive ? 'bg-rose-500' : 'bg-gradient-to-r from-orange-400 to-amber-500'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Presets */}
      <div className="flex items-center gap-1.5 justify-between">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Быстрый выбор:</span>
        <div className="flex items-center gap-1">
          {presets.map((preset) => (
            <button
              key={preset}
              onClick={() => handleStartTimer(preset)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                totalSeconds === preset && (isActive || secondsLeft === preset)
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-orange-50 dark:hover:bg-orange-950/40'
              }`}
            >
              {preset}с
            </button>
          ))}
        </div>
      </div>

      {/* Finished Alert Banner */}
      {deliveryFailed && <p role="status">Не удалось обновить таймер в Telegram.</p>}
      {showFinishedAlert && (
        <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-2.5 flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-200 animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-bounce" />
            <span>
              Время отдыха вышло! Пора к следующему подходу{' '}
              <BicepsFlexed className="inline-block align-text-bottom" size={15} aria-hidden="true" />
            </span>
          </div>
          <button
            onClick={() => setShowFinishedAlert(false)}
            className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-md hover:bg-emerald-700 transition-colors"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
};
