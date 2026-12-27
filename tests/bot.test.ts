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
