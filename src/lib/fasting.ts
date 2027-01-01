import type { FastingLog } from '../types';

export const hour = 3600000;
export const clockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export function shortDuration(ms: number) {
  const mins = Math.floor(ms / 60000);
  if (!mins && ms > 0) return '< 1 мин';
  if (mins < 60) return mins + ' мин';
  return Math.floor(mins / 60) + ' ч' + (mins % 60 ? ' ' + (mins % 60) + ' мин' : '');
}

export function fastingWeek(logs: FastingLog[], now: number) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6 + i);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    return { start: +start, end: Math.min(now, +end), duration: 0 };
  });
  const sessions = logs
    .flatMap((log) => {
      const start = Date.parse(log.start_time);
      // An active log's end_time is its scheduled goal, never time already spent.
      const end = log.status === 'active' ? now : Math.min(now, Date.parse(log.end_time ?? ''));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || start > now) return [];
      for (const day of days) {
        day.duration += Math.max(0, Math.min(end, day.end) - Math.max(start, day.start));
      }
      return [{ log, start, end, duration: end - start }];
    })
    .sort((a, b) => b.start - a.start);
  const recent = sessions.filter((s) => s.end >= days[0].start);
  const finished = recent.filter((s) => s.log.status !== 'active');
  return {
    days,
    sessions,
    recent,
    completed: finished.filter((s) => s.log.status === 'completed').length,
    finished: finished.length,
    average: finished.length ? finished.reduce((sum, s) => sum + s.duration, 0) / finished.length : 0,
    longest: finished.reduce((max, s) => Math.max(max, s.duration), 0),
  };
}
