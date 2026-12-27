import { apiFetch } from '../lib/supabase';
import React, { useState } from 'react';
import { WorkoutLog } from '../types';
import { getTodayString } from '../lib/storage';

export function ImportWorkouts({
  id,
  workouts,
  onImport,
}: {
  id: string;
  workouts: WorkoutLog[];
  onImport: (rows: WorkoutLog[]) => void;
}) {
  const [preview, setPreview] = useState<WorkoutLog[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function load(file?: File) {
    setBusy(true);
    setPreview([]);
    setMessage('');
    try {
      if (file && file.size > 5_000_000) throw new Error('Выберите JSON до 5 МБ.');
      const logs = file ? JSON.parse(await file.text()) : undefined;
      const response = await apiFetch('/api/antigravity/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, logs }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const known = new Set(workouts.map((w) => w.id));
      const rows = result.filter((w: WorkoutLog) => w.date <= getTodayString() && !known.has(w.id));
      setPreview(rows);
      if (!rows.length) setMessage('Новых завершённых тренировок нет.');
    } catch (e) {
      setMessage(e instanceof SyntaxError ? 'Проверьте формат JSON.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="mx-auto max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 p-3 text-xs space-y-3">
      <summary className="font-bold cursor-pointer">Импорт из Antigravity.me</summary>
      <p>
        Проверьте последние 50 тренировок с сервера или выберите JSON из /api/logs. Записи без расхода калорий
        не изменят баланс.
      </p>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          disabled={busy}
          onClick={() => load()}
          className="rounded-xl bg-slate-900 px-3 py-2 text-white"
        >
          {busy ? 'Проверяем…' : 'Проверить сервер'}
        </button>
        <label className="cursor-pointer rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2">
          Открыть JSON
          <input
            type="file"
            accept=".json"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) load(file);
            }}
          />
        </label>
      </div>
      {message && <p role="status">{message}</p>}
      {!!preview.length && (
        <>
          <ul className="max-h-44 overflow-y-auto">
            {preview.map((w) => (
              <li className="py-1" key={w.id}>
                {w.date} · {w.title} · {w.duration_minutes || '—'} мин
              </li>
            ))}
          </ul>
          <button
            className="bg-emerald-700 text-white rounded-xl px-3 py-2"
            onClick={() => {
              onImport(preview);
              setPreview([]);
              setMessage('Добавлено тренировок — ' + preview.length);
            }}
          >
            Добавить в дневник ({preview.length})
          </button>
        </>
      )}
      <p className="text-slate-500 break-all">ID FitAI для привязки — {id}</p>
    </details>
  );
}
