import { useEffect, useCallback, useState, useRef } from 'react';
import { ArrowUpRight, RefreshCw, Dumbbell, CheckCircle2 } from 'lucide-react';
import type { WorkoutLog } from '../types';
import { apiFetch } from '../lib/supabase';
import { getTodayString } from '../lib/storage';

export function useLinkedWorkouts(enabled: boolean, schedule: boolean) {
  const [rows, setRows] = useState<WorkoutLog[]>([]);
  const [linked, setLinked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const refresh = useCallback(async () => {
    if (!enabled || active.current || document.hidden) return;
    active.current = true;
    setBusy(true);
    try {
      const response = await apiFetch('/api/antigravity/feed', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (data.linked && !Array.isArray(data.workouts)) throw Error();
      setLinked(!!data.linked);
      setRows(data.linked ? data.workouts : []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    void refresh();
    window.addEventListener('fitai-activated', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('fitai-activated', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, refresh]);
  useEffect(() => {
    if (schedule) void refresh();
  }, [schedule, refresh]);
  useEffect(() => {
    if (!linked) return;
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [linked, refresh]);
  return { rows: rows.filter((w) => w.date <= getTodayString()), linked, failed, busy, refresh };
}

export function LinkedWorkouts({
  feed,
  choose,
}: {
  feed: ReturnType<typeof useLinkedWorkouts>;
  choose: (date: string) => void;
}) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(false);
  async function open() {
    setOpening(true);
    setError(false);
    try {
      const r = await apiFetch('/api/antigravity/connect', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
      });
      const { url } = await r.json();
      if (!r.ok || !url) throw Error();
      const tg = window.Telegram?.WebApp;
      if (tg?.initData && tg.openLink) tg.openLink(url);
      else location.assign(url);
    } catch {
      setError(true);
    } finally {
      setOpening(false);
    }
  }
  if (!feed.linked && !feed.failed) return null;
  return (
    <section className="fit-linked fit-import mx-auto max-w-md space-y-3">
      <div className="flex items-center gap-2">
        <Dumbbell size={18} />
        <strong className="grow">Antigravity.me</strong>
        <button
          type="button"
          className="fit-quiet"
          aria-label="Обновить тренировки"
          disabled={feed.busy}
          onClick={feed.refresh}
        >
          <RefreshCw className={feed.busy ? 'animate-spin' : ''} size={16} />
        </button>
      </div>
      {feed.failed ? (
        <p role="status">Не удалось обновить тренировки. Попробуйте ещё раз.</p>
      ) : (
        <div className="flex items-center gap-1 text-[var(--pine)]">
          <CheckCircle2 size={15} />
          Автоперенос включён · {feed.rows.length} в дневнике
        </div>
      )}
      {feed.linked && (
        <>
          {feed.rows.length > 0 && (
            <details>
              <summary>История тренировок</summary>
              <div className="max-h-64 overflow-auto">
                {feed.rows.map((w) => (
                  <button
                    type="button"
                    key={w.id}
                    className="flex text-left items-center justify-between w-full py-3 gap-3 border-b border-[var(--hair)]"
                    onClick={() => choose(w.date)}
                  >
                    <span className="min-w-0 break-words">
                      <b>{w.title}</b>
                      <span className="block text-[var(--dim)]">
                        {w.date.split('-').reverse().join('.')}
                        {w.duration_minutes ? ' · ' + w.duration_minutes + ' мин' : ''}
                        {w.set_count ? ' · подходов ' + w.set_count : ''}
                      </span>
                    </span>
                    <ArrowUpRight className="shrink-0" size={16} />
                  </button>
                ))}
              </div>
            </details>
          )}
          <button
            type="button"
            onClick={open}
            disabled={opening}
            className="fit-primary w-full flex items-center justify-center gap-2"
          >
            {opening ? 'Открываем…' : 'Открыть Antigravity'}
            <ArrowUpRight size={17} />
          </button>
          {error && <p role="status">Не удалось открыть Antigravity. Войдите в FitAI заново.</p>}
        </>
      )}
    </section>
  );
}
