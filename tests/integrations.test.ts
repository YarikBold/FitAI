import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { convertLogs } from '../server/antigravity';
import { telegramRecipient } from '../server/integrations';
import { keyNames } from '../server/geminiKeys';

test('Antigravity preview filters incomplete sessions and duplicate IDs', () => {
  const row = { user_id: 'demo', id: '1', date: '2026-01-01', completed: true };
  assert.equal(convertLogs([row, row, { ...row, id: '2', completed: false }], 'demo').length, 1);
  assert.throws(() => convertLogs([row], 'other'));
});
test('Telegram requires signed launch parameters', async () => {
  await assert.rejects(telegramRecipient('chat_id=1', 1));
  await assert.rejects(telegramRecipient('user=x&user=y', 1));
});
test('FitAI guards APIs with a Supabase session and binds the preview to the account', async () => {
  process.env.NODE_ENV = 'test';
  const { app } = await import('../server/app.js');
  const identity = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url !== '/auth/v1/user' || req.headers.authorization !== 'Bearer demo') res.writeHead(401);
    res.end(
      JSON.stringify({ id: 'demo', email_confirmed_at: '2026-01-01T00:00:00Z', email: 'demo@example.org' }),
    );
  });
  const local = app.listen(0, '127.0.0.1');
  identity.listen(0, '127.0.0.1');
  await Promise.all([local, identity].map((s) => new Promise<void>((r) => s.once('listening', () => r()))));
  const base = 'http://127.0.0.1:' + (local.address() as AddressInfo).port;
  process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:' + (identity.address() as AddressInfo).port;
  process.env.VITE_SUPABASE_ANON_KEY = 'demo';
  for (const name of keyNames) delete process.env[name];
  delete process.env.TELEGRAM_BOT_TOKEN;
  const post = (path: string, id?: string) =>
    fetch(base + '/api/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(id ? { Authorization: 'Bearer demo' } : {}) },
      body: JSON.stringify({ id, logs: [] }),
    });
  try {
    for (const path of [
      'gemini/chat',
      'antigravity/preview',
      'antigravity/feed',
      'antigravity/connect',
      'telegram/notify',
      'telegram/session',
      'telegram/schedule',
    ])
      assert.equal((await post(path)).status, 401);
    assert.equal((await post('telegram-webhook')).status, 403);
    assert.equal((await post('fitai-clock')).status, 403);
    assert.equal((await post('sync/save')).status, 410);
    assert.equal((await post('gemini/chat', 'demo')).status, 503);
    assert.equal((await post('antigravity/preview', 'other')).status, 403);
    assert.equal((await post('antigravity/preview', 'demo')).status, 200);
  } finally {
    local.close();
    identity.close();
  }
});

test('Daily target reduces carbs only by the actual calorie adjustment', async () => {
  const { getDailyTargetForDate } = await import('../src/lib/storage');
  const macros = { proteins_g: 90, fats_g: 40, carbs_g: 120, fiber_g: 25 };
  for (const [base, offset] of [
    [1200, 0],
    [1240, -40],
    [1800, -100],
  ]) {
    const target = getDailyTargetForDate('2026-01-05', base, macros);
    assert.equal(target.targetCalories, base + offset);
    assert.equal(target.offset, offset);
    assert.equal(target.macros.carbs_g, 120 + offset / 4);
  }
});

test('Local browser permission never enrolls a device for remote push', async () => {
  const { requestNotificationPermission } = await import('../src/lib/notifications');
  const originals = new Map(
    ['window', 'Notification', 'navigator'].map((key) => [
      key,
      Object.getOwnPropertyDescriptor(globalThis, key),
    ]),
  );
  let subscriptions = 0;
  try {
    const Notification = { requestPermission: async () => 'granted' };
    Object.defineProperties(globalThis, {
      window: { configurable: true, value: { Notification } },
      Notification: { configurable: true, value: Notification },
      navigator: {
        configurable: true,
        value: {
          serviceWorker: {
            register: async () => ({}),
            get ready() {
              subscriptions++;
              return Promise.resolve({});
            },
          },
          PushManager: {},
        },
      },
    });
    assert.equal(await requestNotificationPermission(), 'granted');
    assert.equal(subscriptions, 0);
  } finally {
    for (const [key, original] of originals) {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
