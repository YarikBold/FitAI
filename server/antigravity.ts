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
      tonnage: z.number().nonnegative().nullish(),
      set_count: z.number().int().nonnegative().nullish(),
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
      ...(row.set_count ? { set_count: row.set_count, tonnage: row.tonnage ?? 0 } : {}),
    });
  }
  return [...unique.values()];
}

export const antigravity = Router();
const baseEntry = z.strictObject({
  exercise: key,
  sets: z.number().int().min(1).max(15),
  target: z.string().min(1).max(24),
});
const trainingRequest = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('program'),
    date: z.iso.date(),
    program: z.strictObject({
      id: key,
      name: z.string().trim().min(1).max(80),
      revision: z.number().int().nonnegative(),
      activate: z.boolean(),
      schedule: z.array(z.number().int().min(1).max(7)).min(1).max(7),
      entries: z
        .array(
          baseEntry.extend({
            day: z.number().int().min(1).max(7),
            weight: z.number().min(0).max(2000).nullable(),
            rest: z.number().int().min(0).max(900),
          }),
        )
        .min(1)
        .max(140),
    }),
  }),
  z.strictObject({
    action: z.literal('adapt'),
    date: z.iso.date(),
    preferences: z.string().trim().min(1).max(600),
    entries: z.array(baseEntry).max(20),
  }),
  z.strictObject({
    action: z.literal('illustration'),
    date: z.iso.date(),
    exercise: key,
    static: z.boolean(),
  }),
  z.strictObject({ action: z.literal('parse'), date: z.iso.date(), text: z.string().min(1).max(1500) }),
  z.strictObject({
    action: z.literal('suggest'),
    date: z.iso.date(),
    exercise: key,
    target: z.string().max(99),
    rir: z.number().min(0).max(10),
    weight: z.number().positive().max(2000),
    reps: z.number().int().positive().max(999),
  }),
  z.strictObject({ action: z.literal('load'), date: z.iso.date() }),
  z.strictObject({
    action: z.literal('finish'),
    date: z.iso.date(),
    id: z.string().regex(/^fitai-[a-f0-9-]{36}$/),
    plan: key.optional(),
    day: z.number().int().positive().optional(),
    bench: z.boolean().optional(),
    title: z.string().trim().min(1).max(120),
    notes: z.string().max(2000),
    minutes: z.number().int().min(1).max(1440),
    cardio: z.boolean(),
    distance: z.number().min(0).max(2000),
    sets: z
      .array(
        z.strictObject({
          exercise: key,
          weight: z.number().min(0).max(2000),
          reps: z.number().int().min(1).max(86400),
          rir: z.number().min(0).max(10).nullable(),
        }),
      )
      .max(300),
  }),
]);

antigravity.post('/training', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const input = trainingRequest.safeParse(req.body);
  if (!input.success) return res.sendStatus(400);
  try {
    const base = process.env.ANTIGRAVITY_URL;
    if (!base || !/^https:\/\/[a-z\d-]+\.vercel\.app\/?$/.test(base)) throw Error();
    const auth = await linked('issue', res.locals.id);
    if (!auth.linked) return res.sendStatus(403);
    if (!/^[a-f0-9]{64}$/.test(auth.ticket)) throw Error();
    const result = await fetch(new URL('/internal/training', base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(22000),
      body: JSON.stringify({ ticket: auth.ticket, input: input.data }),
    });
    if (!result.ok) return res.sendStatus([400, 409].includes(result.status) ? result.status : 503);
    const {
      saved,
      plans,
      exercises,
      sessions,
      goals,
      records,
      bench,
      image,
      sets,
      weight,
      reps,
      programId,
      proposal,
    } = await result.json();
    if (input.data.action === 'program') {
      if (
        programId !== input.data.program.id ||
        !Array.isArray(plans) ||
        !plans.some((p) => p.id === programId)
      )
        throw Error();
      return res.json({ programId, plans });
    }
    if (input.data.action === 'adapt') {
      if (!Array.isArray(proposal) || !proposal.length) throw Error();
      return res.json({ proposal });
    }
    if (input.data.action === 'illustration') return res.json({ image });
    if (input.data.action === 'parse') return res.json({ sets });
    if (input.data.action === 'suggest') return res.json({ weight, reps });
    if (input.data.action === 'finish') {
      if (saved !== input.data.id) throw Error();
      return res.json({ saved });
    }
    if (![plans, exercises, sessions, goals, records].every(Array.isArray)) throw Error();
    return res.json({ plans, exercises, sessions, goals, records, bench });
  } catch {
    return res.sendStatus(503);
  }
});

async function linked(action: 'feed' | 'issue', uid: string) {
  const key = process.env.FITAI_SPORT_KEY;
  const url = process.env.VITE_SUPABASE_URL;
  const apikey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!key) return { linked: false };
  if (!url || !apikey) throw Error();
  const r = await fetch(new URL('/rest/v1/rpc/fitai_sport', url), {
    method: 'POST',
    redirect: 'error',
    headers: { apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: key, p_action: action, p_data: { uid } }),
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw Error();
  return r.json();
}

antigravity.post(['/feed', '/connect'], async (req, res) => {
  try {
    const open = req.path === '/connect';
    const data = await linked(open ? 'issue' : 'feed', res.locals.id);
    if (!data.linked) return res.json({ linked: false });
    const base = process.env.ANTIGRAVITY_URL;
    if (!base || !/^https:\/\/[a-z\d-]+\.vercel\.app\/?$/.test(base)) throw Error();
    if (open) {
      if (!/^[a-f0-9]{64}$/.test(data.ticket)) throw Error();
      return res.json({ url: new URL('/auth/connect#' + data.ticket, base).href });
    }
    const workouts = convertLogs(data.logs, data.athlete).map((w) => ({ ...w, linked: true }));
    return res.json({ linked: true, workouts });
  } catch {
    return res.status(503).json({ error: 'Не удалось обновить тренировки.' });
  }
});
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
    if (process.env.FITAI_SPORT_KEY) {
      const result = await linked('feed', id);
      if (!result.linked)
        return res.status(403).json({ error: 'Нет привязки. Для ручного импорта выберите JSON.' });
      return res.json(convertLogs(result.logs, result.athlete));
    }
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
