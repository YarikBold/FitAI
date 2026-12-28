import type { Express } from 'express';
import { sendReminder } from './telegramMessages.js';
import { readPlan, type Slot } from '../src/lib/reminderPlan.js';
import { setTimeout as delay } from 'node:timers/promises';

export const scheduled = () =>
  Boolean(
    process.env.FITAI_CLOCK_KEY && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET,
  );
export async function reminders(action: string, data: object) {
  const key = process.env.FITAI_CLOCK_KEY;
  const url = process.env.VITE_SUPABASE_URL;
  const apikey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key || !apikey) throw Error('Missing clock configuration');
  const r = await fetch(new URL('/rest/v1/rpc/fitai_reminders', url), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    headers: {
      'Content-Type': 'application/json',
      apikey,
      ...(apikey.startsWith('eyJ') ? { Authorization: 'Bearer ' + apikey } : {}),
    },
    body: JSON.stringify({ p_key: key, p_action: action, p_data: data }),
  });
  if (!r.ok) throw Error('Clock unavailable');
  return await r.json();
}

export function parseAction(body: any) {
  switch (body?.action) {
    case 'save':
    case 'enable': {
      const plan = readPlan(body.plan);
      return plan ? { action: body.action as 'save' | 'enable', data: { plan } } : null;
    }
    case 'off':
      return { action: 'off', data: {} };
    case 'rest': {
      const until = body.until;
      if (
        until !== null &&
        (!Number.isSafeInteger(until) || until < Date.now() - 10000 || until > Date.now() + 610000)
      )
        return null;
      return { action: 'rest', data: { until } };
    }
    default:
      return null;
  }
}

const messages: Record<Slot | 'workout_rest' | 'fasting_open', [string, string]> = {
  breakfast: ['food', 'Доброе утро!\n\nДобавь завтрак по фото, голосом или вручную.'],
  food: ['food', 'Как прошёл обед?\n\nЕсли уже пообедал, добавь блюдо в дневник.'],
  food2: ['food', 'Вспомним, что было на ужин?\n\nДобавь блюдо по фото, голосом или вручную.'],
  water: ['water', 'Время для воды\n\nЕсли уже пил воду, отметь её в дневнике.'],
  water2: ['water', 'Вода за день\n\nПроверь, всё ли записано за сегодня.'],
  steps: ['steps', 'Сколько шагов сегодня?\n\nПосмотри счётчик на телефоне и добавь результат.'],
  workout: [
    'workout_rest',
    'Планы на тренировку\n\nОткрой расписание и посмотри, что запланировано на сегодня.',
  ],
  stats: [
    'stats',
    'Итоги дня\n\nЗагляни в графики, чтобы сравнить сегодняшний результат с предыдущими днями.',
  ],
  reactivation: ['reactivation', 'Как дела?\n\nПродолжай с сегодняшнего дня. Можно начать с одной записи.'],
  workout_rest: ['workout_rest', 'Время отдыха вышло!\n\nТаймер между подходами завершён.'],
  fasting_open: [
    'fasting_open',
    'Таймер голодания завершён\n\nЗапланированное время прошло. Открой дневник, чтобы завершить интервал.',
  ],
};

export async function setupWebhook(token: string, secret: string, base: string) {
  const target = new URL('/api/telegram-webhook', base);
  if (target.origin !== 'https://fitai-studio-phi.vercel.app') throw Error('Unexpected bot host');
  const call = async (method: string, body = {}) => {
    const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) throw Error('Bot setup unavailable');
    const data = await r.json();
    if (!data.ok) throw Error('Bot setup unavailable');
    return data.result;
  };
  if ((await call('getMe')).username?.toLowerCase() !== 'fitai_67bot') return 'mismatch';
  const current = await call('getWebhookInfo');
  if (current.url && current.url !== target.href) return 'external';
  await call('setWebhook', {
    url: target.href,
    allowed_updates: ['message'],
    secret_token: secret,
    drop_pending_updates: false,
  });
  return (await call('getWebhookInfo')).url === target.href ? 'ready' : 'unconfirmed';
}

export function installClock(app: Express) {
  app.post('/api/fitai-clock', async (req, res) => {
    const ticket = req.body?.ticket;
    if (
      !scheduled() ||
      typeof ticket !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(ticket)
    )
      return res.sendStatus(403);
    try {
      const result = await reminders('tick', { ticket });
      if (result.invalid) return res.sendStatus(403);
      const token = process.env.TELEGRAM_BOT_TOKEN!;
      if (result.kind === 'setup') {
        const state = await setupWebhook(
          token,
          process.env.TELEGRAM_WEBHOOK_SECRET!,
          process.env.FITAI_APP_URL!,
        );
        return res.json({ state });
      }
      if (result.kind === 'probe') return res.json({ state: 'connected' });
      if (result.kind !== 'dispatch' || !Array.isArray(result.items)) return res.sendStatus(503);
      const batches = new Map<number, (keyof typeof messages)[]>();
      for (const { chat, slot } of result.items) {
        if (!Number.isSafeInteger(chat) || chat <= 0 || !Object.hasOwn(messages, slot)) continue;
        batches.set(chat, [...(batches.get(chat) || []), slot]);
      }
      let sent = 0,
        failed = 0;
      await Promise.all(
        [...batches].map(async ([chat, slots]) => {
          for (const [index, slot] of slots.entries()) {
            if (index) await delay(1100);
            const [kind, text] = messages[slot];
            const status = await sendReminder(token, chat, text, kind).catch(() => 502);
            if (status === 200) sent++;
            else failed++;
            if (status === 410) {
              await reminders('stop', { chat });
              break;
            }
          }
        }),
      );
      return res.json({ sent, failed });
    } catch {
      return res.sendStatus(503);
    }
  });
}
