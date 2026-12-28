import { scheduled, reminders, parseAction } from './reminders.js';
import { reminderTag, sendReminder } from './telegramMessages.js';
import express, { type Express, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import { validate3rd } from '@tma.js/init-data-node';
import { antigravity } from './antigravity.js';
import { configuredKeys } from './geminiKeys.js';

const requireUser: RequestHandler = async (req, res, next) => {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Войдите в FitAI.' });
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).json({ error: 'CalZen не настроен.' });
  try {
    const sb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user?.email || !data.user.email_confirmed_at)
      return res.status(401).json({ error: 'Войдите в FitAI заново.' });
    res.locals.id = data.user.id;
    next();
  } catch {
    res.status(503).json({ error: 'CalZen временно недоступен.' });
  }
};

export async function telegramRecipient(raw: unknown, botId: number) {
  if (typeof raw !== 'string' || raw.length > 8192 || !Number.isSafeInteger(botId) || botId <= 0)
    throw Error();
  const params = new URLSearchParams(raw);
  if (new Set(params.keys()).size !== params.size || Number(params.get('auth_date')) > Date.now() / 1000 + 30)
    throw Error();
  await validate3rd(raw, botId, { expiresIn: 3600 });
  const id = JSON.parse(params.get('user') || '{}').id;
  if (!Number.isSafeInteger(id) || id <= 0) throw Error();
  return id;
}

export function installIntegrations(app: Express) {
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(
    ['/api/gemini', '/api/telegram', '/api/antigravity'],
    requireUser,
    rateLimit({
      windowMs: 60_000,
      limit: 30,
      keyGenerator: (_req, res) => res.locals.id,
      message: { error: 'Повторите через минуту.' },
    }),
  );
  app.use('/api/telegram', express.json({ limit: '24kb' }));
  app.use('/api/telegram-webhook', express.json({ limit: '128kb' }));
  app.use(express.json({ limit: 4_000_000 }));
  const invalidBody: express.ErrorRequestHandler = (err, _req, res, _next) => {
    const large = err.status === 413;
    res
      .status(large ? 413 : 400)
      .json({ error: large ? 'Запрос превышает 4 МБ.' : 'Проверьте формат JSON.' });
  };
  app.use(invalidBody);
  app.use('/api/antigravity', antigravity);
  app.use('/api/sync', (_req, res) => res.sendStatus(410));
  app.use('/api/gemini', (_req, res, next) => {
    if (!configuredKeys().length) return res.status(503).json({ error: 'Gemini не настроен на сервере.' });
    next();
  });
  app.post(['/api/telegram/notify', '/api/telegram/session', '/api/telegram/schedule'], async (req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return res.sendStatus(503);
    const { text, initData, category } = req.body || {};
    const session = req.path === '/api/telegram/session';
    const schedule = req.path === '/api/telegram/schedule';
    if (!session && !schedule && (typeof text !== 'string' || !text.trim() || text.length > 4000))
      return res.sendStatus(400);
    let chat: number;
    try {
      chat = await telegramRecipient(initData, Number(token.split(':')[0]));
    } catch {
      return res.sendStatus(403);
    }
    const tag = reminderTag(res.locals.id, chat, token);
    try {
      const pair = { uid: res.locals.id, chat };
      if (session) return res.json({ tag, ...(scheduled() ? await reminders('session', pair) : {}) });
      if (schedule) {
        if (!scheduled()) return res.sendStatus(503);
        const change = parseAction(req.body);
        if (!change) return res.sendStatus(400);
        const result = await reminders(change.action, { ...pair, ...change.data });
        if (result.conflict) return res.sendStatus(409);
        if (result.invalid) return res.sendStatus(400);
        return res.json({ ...result, tag });
      }
      if (scheduled() && category !== 'welcome') {
        const { plan } = await reminders('session', pair);
        if (!plan || category !== 'fasting_closed' || !plan.fast) return res.sendStatus(409);
      }
      const status = await sendReminder(token, chat, text, category);
      if (status !== 200) return res.sendStatus(status);
      return res.json({ ok: true, tag });
    } catch {
      return res.sendStatus(502);
    }
  });
}
