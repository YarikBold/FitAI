import { formatReminder, reminderTag, sendReminder } from '../server/telegramMessages';
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkBot } from '../scripts/check-bot.js';

test('Production checks only bot identity, never sends messages or reports credentials', async () => {
  const env = { VERCEL_ENV: 'production', TELEGRAM_BOT_TOKEN: '123:dummy' };
  const calls: string[] = [];
  const mock = async (url: Parameters<typeof fetch>[0]) => {
    calls.push(String(url));
    return Response.json({ ok: true, result: { username: 'fitai_67Bot', is_bot: true } });
  };
  assert.equal(await checkBot({ ...env, VERCEL_ENV: 'preview' }, mock), undefined);
  assert.equal(await checkBot({ VERCEL_ENV: 'production' }, mock), undefined);
  assert.equal(await checkBot(env, mock), 'identity verified');
  assert.deepEqual(calls, ['https://api.telegram.org/bot123:dummy/getMe']);
  assert.equal(
    await checkBot(env, async () => Response.json({ ok: true, result: { is_bot: true, username: 'other' } })),
    'bot mismatch',
  );
  assert.equal(await checkBot(env, async () => new Response(null, { status: 401 })), 'token rejected');
  assert.equal(
    await checkBot(env, async () => {
      throw Error(env.TELEGRAM_BOT_TOKEN);
    }),
    'check unavailable',
  );
});
test('Notification formatting escapes text, quotes tips and targets the correct Mini App action', () => {
  const r = formatReminder('Вода 💧\n\n<test> & 250 мл', 'water', 'https://fit.invalid', [
    { emoji: '💧', custom_emoji_id: '765' },
  ]);
  assert.equal(
    r.text,
    '<tg-emoji emoji-id="765">💧</tg-emoji> <b>Вода</b>\n\n<blockquote>&lt;test&gt; &amp; 250 мл</blockquote>',
  );
  const btn = r.reply_markup!.inline_keyboard[0][0];
  assert.equal(btn.web_app.url, 'https://fit.invalid/?fitai=water');
  assert.equal(btn.icon_custom_emoji_id, '765');
  assert.equal(btn.style, 'primary');
  assert.equal(
    formatReminder('Привет', 'welcome', 'https://fit.invalid', []).reply_markup!.inline_keyboard[1].length,
    2,
  );
  assert.notEqual(reminderTag('a', 1, 'test'), reminderTag('b', 1, 'test'));
  assert.notEqual(reminderTag('a', 1, 'test'), reminderTag('a', 2, 'test'));
});
test('Telegram retries only a rejected custom emoji and never retries an uncertain delivery', async (t) => {
  const sends: any[] = [];
  let reject = true;
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    if (String(input).endsWith('/getForumTopicIconStickers'))
      return Response.json({ ok: true, result: [{ emoji: '🔥', custom_emoji_id: '12345' }] });
    sends.push(JSON.parse(String(options?.body)));
    if (!reject) throw Error('timeout');
    if (sends.length === 1) return Response.json({ description: 'invalid custom emoji' }, { status: 400 });
    return Response.json({ ok: true });
  });
  assert.equal(await sendReminder('dummy', 123, 'Привет', 'welcome', 'https://fit.invalid'), 200);
  assert.match(sends[0].text, /tg-emoji/);
  assert.doesNotMatch(sends[1].text, /tg-emoji/);
  assert.equal(sends[1].reply_markup.inline_keyboard[0][0].icon_custom_emoji_id, undefined);
  reject = false;
  await assert.rejects(sendReminder('dummy', 123, 'Ещё', 'water', 'https://fit.invalid'));
  assert.equal(sends.length, 3);
});
import { defaultPlan, readPlan } from '../src/lib/reminderPlan';
import { parseAction, setupWebhook } from '../server/reminders';
test('Reminder schedule validates hours and time zones and binds no client IDs', () => {
  const plan = defaultPlan();
  assert.deepEqual(readPlan(plan), plan);
  assert.equal(readPlan({ ...plan, zone: 'unknown/timezone' }), null);
  for (const water of ['24:00', '13:65', '10', '18:00', true, 1])
    assert.equal(readPlan({ ...plan, times: { ...plan.times, water } }), null);
  assert.deepEqual(parseAction({ action: 'enable', uid: 55, chat: 777, plan }), {
    action: 'enable',
    data: { plan },
  });
  assert.equal(parseAction({ action: 'rest', until: Date.now() + 86400000 }), null);
  assert.equal(parseAction({ action: 'stop' }), null);
});
test('Bot registration checks ownership and does not replace an external webhook or discard updates', async (t) => {
  let url = 'https://other.invalid';
  let changes = 0;
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    const method = String(input).split('/').pop();
    if (method === 'getMe') return Response.json({ ok: true, result: { username: 'fitai_67Bot' } });
    if (method === 'getWebhookInfo') return Response.json({ ok: true, result: { url } });
    assert.equal(method, 'setWebhook');
    const body = JSON.parse(String(options?.body));
    assert.equal(body.secret_token, 'new');
    assert.equal(body.drop_pending_updates, false);
    changes++;
    url = body.url;
    return Response.json({ ok: true, result: true });
  });
  const setup = () => setupWebhook('dummy', 'new', 'https://fitai-studio-phi.vercel.app');
  assert.equal(await setup(), 'external');
  assert.equal(changes, 0);
  url = '';
  assert.equal(await setup(), 'ready');
  assert.equal(changes, 1);
  assert.equal(url, 'https://fitai-studio-phi.vercel.app/api/telegram-webhook');
});
test('Clock ignores injected recipients and only dispatches the batch claimed from Supabase', async (t) => {
  const { app } = await import('../server/app');
  const local = app.listen(0, '127.0.0.1');
  t.after(() => {
    local.close();
  });
  await new Promise<void>((r) => local.once('listening', r));
  Object.assign(process.env, {
    VITE_SUPABASE_URL: 'https://test.invalid',
    VITE_SUPABASE_ANON_KEY: 'test',
    TELEGRAM_BOT_TOKEN: 'dummy',
    TELEGRAM_WEBHOOK_SECRET: 'secret',
    FITAI_CLOCK_KEY: 'clock',
    FITAI_APP_URL: 'https://fit.invalid',
  });
  const request = globalThis.fetch;
  let used = false;
  const sent: any[] = [];
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    const body = JSON.parse(String(options?.body));
    if (String(input).endsWith('/sendMessage')) {
      sent.push(body);
      return Response.json({ ok: true });
    }
    assert.equal(new URL(String(input)).pathname, '/rest/v1/rpc/fitai_reminders');
    assert.equal(body.p_key, 'clock');
    assert.equal(body.p_action, 'tick');
    assert.deepEqual(Object.keys(body.p_data), ['ticket']);
    if (used) return Response.json({ invalid: true });
    used = true;
    return Response.json({ kind: 'dispatch', items: [{ slot: 'water', chat: 444 }] });
  });
  const wake = () =>
    request('http://127.0.0.1:' + (local.address() as any).port + '/api/fitai-clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket: '00000000-0000-4000-8000-000000000001', chat: 999, slot: 'food' }),
    });
  assert.deepEqual(await (await wake()).json(), { sent: 1, failed: 0 });
  assert.equal((await wake()).status, 403);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].chat_id, 444);
  assert.match(sent[0].reply_markup.inline_keyboard[0][0].web_app.url, /fitai=water/);
});
