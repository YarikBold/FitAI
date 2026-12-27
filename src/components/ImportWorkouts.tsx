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
  const [since, setSince] = useState(getTodayString);
  const [selected, setSelected] = useState<string[]>([]);
  const visible = preview.filter((w) => w.date >= since && !workouts.some((saved) => saved.id === w.id));
  const chosen = visible.filter((w) => selected.includes(w.id));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function load(file?: File) {
    setBusy(true);
    setSelected([]);
    setPreview([]);
    setMessage('');
    try {
      if (file && file.size > 4_000_000) throw new Error('Выберите JSON до 4 МБ.');
      const logs = file ? JSON.parse(await file.text()) : undefined;
      const body = JSON.stringify({ id, logs });
      if (new Blob([body]).size > 4_000_000) throw Error('Запрос превышает 4 МБ. Уменьшите файл.');
      const response = await apiFetch('/api/antigravity/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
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
      <label className="flex items-center justify-between gap-2">
        Начиная с
        <input
          type="date"
          className="rounded-lg border p-2 bg-transparent"
          value={since}
          max={getTodayString()}
          onChange={(event) => {
            setSince(event.target.value || getTodayString());
            setSelected([]);
          }}
        />
      </label>
      {message && <p role="status">{message}</p>}
      {!!preview.length && (
        <>
          {!visible.length && (
            <p role="status">За выбранный период новых тренировок нет. Измените дату начала.</p>
          )}
          <ul className="max-h-44 overflow-y-auto">
            {visible.map((w) => (
              <li className="py-1" key={w.id}>
                <label className="flex gap-2 items-center py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0"
                    checked={selected.includes(w.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? [...selected, w.id] : selected.filter((id) => id !== w.id),
                      )
                    }
                  />
                  <span className="break-words min-w-0">
                    {w.date} · {w.title}
                    <br />
                    {w.type === 'strength' ? 'Силовая' : w.type === 'cardio' ? 'Кардио' : w.type}
                    {' · '}
                    {w.duration_minutes || '—'} мин ·{' '}
                    {w.calories_unknown ? 'Расход неизвестен' : w.calories_burned + ' ккал'}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button
            disabled={!chosen.length}
            className="disabled:opacity-50 bg-emerald-700 text-white rounded-xl px-3 py-2"
            onClick={() => {
              onImport(chosen);
              setSelected([]);
              setMessage('Добавлено на устройстве — ' + chosen.length);
            }}
          >
            Добавить в дневник ({chosen.length})
          </button>
        </>
      )}
    </details>
  );
}
