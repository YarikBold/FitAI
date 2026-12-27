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
