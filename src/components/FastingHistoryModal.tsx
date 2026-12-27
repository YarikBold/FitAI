import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  History,
  CheckCircle2,
  AlertCircle,
  Timer,
  Calendar,
  Flame,
  Clock,
  Trash2,
  TrendingUp,
  Target,
  ChevronRight,
  Play,
  Square,
} from 'lucide-react';
import { FastingLog } from '../types';
import { getLocalDateString } from '../lib/storage';

interface FastingHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  fastingLogs: FastingLog[];
  activeFast: FastingLog | null;
  onDeleteLog: (id: string) => Promise<void>;
  onStartFasting: () => Promise<void>;
  onEndFasting: () => Promise<void>;
  currentPlan: string;
}

export const FastingHistoryModal: React.FC<FastingHistoryModalProps> = ({
  isOpen,
  onClose,
  fastingLogs,
  activeFast,
  onDeleteLog,
  onStartFasting,
  onEndFasting,
  currentPlan,
}) => {
  const [filter, setFilter] = useState<'all' | '7days' | 'completed'>('7days');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // 7-day stats calculation
  const sevenDaysStats = useMemo(() => {
    const now = Date.now();
    const first = new Date(now);
    first.setDate(first.getDate() - 6);
    first.setHours(0, 0, 0, 0);

    // Filter logs in last 7 days
    const recentLogs = fastingLogs.filter((log) => {
      const startMs = new Date(log.start_time).getTime();
      return startMs >= first.getTime() && startMs <= now;
    });

    const totalSessions = recentLogs.length;
    const completedCount = recentLogs.filter((l) => l.status === 'completed').length;
    const successRate = totalSessions > 0 ? Math.round((completedCount / totalSessions) * 100) : 0;

    let totalDurationMs = 0;
    let longestMs = 0;
    let validDurationsCount = 0;

    recentLogs.forEach((l) => {
      const start = new Date(l.start_time).getTime();
      const end = l.end_time ? new Date(l.end_time).getTime() : l.status === 'active' ? now : null;
      if (end && end > start) {
        const dur = end - start;
        totalDurationMs += dur;
        if (dur > longestMs) longestMs = dur;
        validDurationsCount++;
      }
    });

    const avgDurationHours =
      validDurationsCount > 0 ? (totalDurationMs / validDurationsCount / (3600 * 1000)).toFixed(1) : '0.0';

    const longestHours = (longestMs / (3600 * 1000)).toFixed(1);

    // Build day-by-day map for past 7 days
    const days: {
      dateStr: string;
      label: string;
      hoursFasted: number;
      isGoalMet: boolean;
      hasFast: boolean;
    }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const isoDate = getLocalDateString(d);
      const dayName = d.toLocaleDateString('ru-RU', { weekday: 'short' });
      const dayNumber = d.getDate();

      // Find logs overlapping this day
      let dayHours = 0;
      let metGoal = false;
      let hadFast = false;

      recentLogs.forEach((l) => {
        const start = new Date(l.start_time);
        const end = l.end_time ? new Date(l.end_time) : l.status === 'active' ? new Date() : null;
        const logDateStr = getLocalDateString(start);

        if (logDateStr === isoDate && end) {
          hadFast = true;
          const durHours = (end.getTime() - start.getTime()) / (3600 * 1000);
          dayHours += durHours;
          if (l.status === 'completed' || durHours >= (l.target_hours || 16)) {
            metGoal = true;
          }
        }
      });

      days.push({
        dateStr: isoDate,
        label: `${dayName} ${dayNumber}`,
        hoursFasted: Math.round(dayHours * 10) / 10,
        isGoalMet: metGoal,
        hasFast: hadFast,
      });
    }

    return {
      recentLogs,
      totalSessions,
      completedCount,
      successRate,
      avgDurationHours,
      longestHours,
      days,
    };
  }, [fastingLogs]);

  // Filtered session list
  const displayedLogs = useMemo(() => {
    let list = [...fastingLogs];
    if (filter === '7days') {
      list = [...sevenDaysStats.recentLogs];
    } else if (filter === 'completed') {
      list = list.filter((l) => l.status === 'completed');
    }

    return list.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
  }, [fastingLogs, filter, sevenDaysStats]);

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteLog(id);
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        id="fasting-history-modal"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/90 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20 shadow-sm">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                История голодания
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  {currentPlan}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Статистика и сессии за последние 7 дней
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Active Fast Callout if running */}
          {activeFast && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-950/80 to-purple-950/80 border border-indigo-500/40 text-white flex items-center justify-between shadow-md">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                </span>
                <div>
                  <div className="text-xs font-bold text-indigo-200">Текущая сессия активна</div>
                  <div className="text-[11px] text-slate-300">
                    Цель: {activeFast.target_hours || 16} ч • Начало:{' '}
                    {new Date(activeFast.start_time).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onEndFasting}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-rose-400/40" />
                <span>Завершить</span>
              </button>
            </div>
          )}

          {/* 7-Day Quick Metric Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center">
              <div className="flex items-center justify-center gap-1 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">
                <Target className="w-3 h-3 text-indigo-500" />
                <span>Цель (7д)</span>
              </div>
              <div className="text-lg font-black text-slate-900 dark:text-white">
                {sevenDaysStats.successRate}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                {sevenDaysStats.completedCount} из {sevenDaysStats.totalSessions} сессий
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center">
              <div className="flex items-center justify-center gap-1 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">
                <Clock className="w-3 h-3 text-amber-500" />
                <span>В среднем</span>
              </div>
              <div className="text-lg font-black text-slate-900 dark:text-white">
                {sevenDaysStats.avgDurationHours}ч
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">длительность</div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center">
              <div className="flex items-center justify-center gap-1 text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-wider mb-1">
                <Flame className="w-3 h-3 text-rose-500" />
                <span>Рекорд (7д)</span>
              </div>
              <div className="text-lg font-black text-slate-900 dark:text-white">
                {sevenDaysStats.longestHours}ч
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">максимум</div>
            </div>
          </div>

          {/* 7-Day Mini Timeline Bar */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
                Динамика за 7 дней
              </span>
              <span className="text-[10px] text-slate-400 font-normal">зеленый = цель достигнута</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {sevenDaysStats.days.map((day, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-full py-2 px-1 rounded-xl text-[10px] font-bold flex flex-col items-center justify-center border transition-all ${
                      day.isGoalMet
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                        : day.hasFast
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700/60 text-slate-400'
                    }`}
                  >
                    {day.hasFast ? (
                      <span>{day.hoursFasted}ч</span>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-600">—</span>
                    )}
                  </div>
                  <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                    {day.label.split(' ')[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Filter Pills & Session List Title */}
          <div className="flex items-center justify-between pt-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Список сессий ({displayedLogs.length})
            </h3>
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/60 dark:bg-slate-800 rounded-xl border border-slate-300/60 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setFilter('7days')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filter === '7days'
                    ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                7 дней
              </button>
              <button
                type="button"
                onClick={() => setFilter('completed')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filter === 'completed'
                    ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Успешные
              </button>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filter === 'all'
                    ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Все
              </button>
            </div>
          </div>

          {/* Session Cards List */}
          <div className="space-y-2.5">
            {displayedLogs.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
                <Timer className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  В выбранном периоде нет записей
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                  Запустите таймер голодания в виджете, чтобы фиксировать сессии и отслеживать прогресс
                </p>
                {!activeFast && (
                  <button
                    type="button"
                    onClick={onStartFasting}
                    className="mt-3.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Начать голодание</span>
                  </button>
                )}
              </div>
            ) : (
              displayedLogs.map((log) => {
                const startDate = new Date(log.start_time);
                const endDate = log.end_time ? new Date(log.end_time) : null;
                const targetH = log.target_hours || 16;
                const nowMs = Date.now();
                const actualMs = endDate
                  ? endDate.getTime() - startDate.getTime()
                  : log.status === 'active'
                    ? nowMs - startDate.getTime()
                    : 0;

                const actualHours = (actualMs / (3600 * 1000)).toFixed(1);
                const isSuccess = log.status === 'completed' || parseFloat(actualHours) >= targetH;
                const isActive = log.status === 'active';

                const formattedStart = startDate.toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                const formattedEnd = endDate
                  ? endDate.toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : isActive
                    ? 'В процессе'
                    : 'Завершено';

                return (
                  <div
                    key={log.id || log.start_time}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-400/40 dark:hover:border-indigo-500/40 transition-all flex items-center justify-between gap-3 shadow-xs"
                  >
                    {/* Left: Status Icon & Details */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-500 animate-pulse'
                            : isSuccess
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                        }`}
                      >
                        {isActive ? (
                          <Timer className="w-4 h-4" />
                        ) : isSuccess ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <AlertCircle className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {actualHours}ч из {targetH}ч
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md ${
                              isActive
                                ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
                                : isSuccess
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {isActive ? 'Идёт' : isSuccess ? 'Выполнено' : 'Не до конца'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {log.fasting_plan || `${targetH}:${Math.max(0, 24 - targetH)}`}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {formattedStart} → {formattedEnd}
                        </div>
                      </div>
                    </div>

                    {/* Right: Delete Action */}
                    <div className="shrink-0 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(log.id)}
                        disabled={deletingId === log.id}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Удалить запись"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-between transition-colors">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Всего записей:{' '}
            <span className="font-bold text-slate-800 dark:text-slate-200">{fastingLogs.length}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white dark:text-slate-100 border border-transparent dark:border-slate-700 font-bold text-xs shadow-sm transition-all cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
