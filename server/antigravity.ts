import { Router } from 'express';
import { z } from 'zod';
import type { WorkoutLog } from '../src/types';

const key = z.union([z.string().min(1).max(160), z.number().int()]).transform(String);
const logs = z
  .array(
    z.object({
      id: key,
      user_id: key,
      completed: z.boolean(),
      date: z.iso.date(),
      session_type: z.string().nullish(),
      display_title: z.string().nullish(),
      notes: z.string().nullish(),
      plan_name: z.string().nullish(),
      total_duration_minutes: z.coerce.number().nonnegative().max(1440).nullish(),
      calories_burned: z.number().nonnegative().nullish(),
    }),
  )
  .max(5000);

export function convertLogs(input: unknown, owner?: string): WorkoutLog[] {
  const rows = logs.parse(input);
  const unique = new Map<string, WorkoutLog>();
  for (const row of rows) {
    if (row.user_id !== (owner ?? rows[0].user_id)) throw new Error('Проверьте владельца тренировок.');
    if (!row.completed) continue;
    const id = 'ag:' + encodeURIComponent(row.user_id) + ':' + encodeURIComponent(row.id);
    unique.set(id, {
      id,
      date: row.date,
      logged_at: '',
      title: (row.display_title || row.notes || row.plan_name || 'Тренировка').slice(0, 200),
      type: row.session_type || 'strength',
      duration_minutes: row.total_duration_minutes ?? 0,
      calories_burned: row.calories_burned ?? 0,
      calories_unknown: row.calories_burned == null,
    });
  }
  return [...unique.values()];
}

export const antigravity = Router();
antigravity.post('/preview', async (req, res) => {
  const { id } = res.locals;
  if (req.body?.id !== id) return res.status(403).json({ error: 'Войдите заново.' });
  let owner: string | undefined;
  try {
    const mapping = z
      .record(z.string(), z.string().regex(/^[\w-]{1,160}$/))
      .parse(JSON.parse(process.env.ANTIGRAVITY_USERS || '{}'));
    if (Object.hasOwn(mapping, id)) owner = mapping[id];
  } catch {
    return res.status(503).json({ error: 'Проверьте настройку привязок профилей.' });
  }
  if (req.body.logs !== undefined) {
    try {
      return res.json(convertLogs(req.body.logs, owner));
    } catch {
      return res
        .status(400)
        .json({ error: 'Проверьте формат JSON и принадлежность тренировок выбранному профилю.' });
    }
  }
  try {
    const base = process.env.ANTIGRAVITY_URL;
    if (!base || !owner) {
      return res.status(503).json({
        error: 'Связь с сервером не настроена. Загрузите JSON или привяжите ID профиля в настройках сервера.',
      });
    }
    const url = new URL('/api/logs/' + owner, base);
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error();
    const result = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'error' });
    if (!result.ok) throw new Error();
    res.json(
      convertLogs(await result.json(), owner)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 50),
    );
  } catch {
    res.status(502).json({ error: 'Не удалось получить тренировки. Проверьте адрес и привязку профиля.' });
  }
});
