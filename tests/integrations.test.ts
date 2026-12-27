import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { convertLogs } from '../server/antigravity';
import { telegramRecipient } from '../server/integrations';

test('CalZen: legacy rows, isolation and conflicts', async () => {
  const pg = new PGlite();
  const a = '00000000-0000-4000-8000-000000000001',
    b = '00000000-0000-4000-8000-000000000002';
  try {
    await pg.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, deleted_at timestamptz, banned_until timestamptz);
 insert into auth.users(id,email,email_confirmed_at) values ('${a}','a@example.invalid',now()),('${b}','b@example.invalid',null);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
 create table profiles(user_id text primary key, name text);
 create table food_logs(user_id text, logged_at timestamptz, title text);
 create table fasting_sessions(user_id uuid, start_time timestamptz);
 insert into profiles values ('${a}','A'),('${b}','B');
 insert into food_logs values ('${a}','2026-03-01 09:00Z','early'),('${a}','2026-03-01 12:00Z','late');
 insert into fasting_sessions values ('${a}','2026-03-01 12:00Z');`);
    const legacy = ['profiles', 'food_logs', 'fasting_sessions'];
    for (const table of legacy) {
      await pg.exec(`grant all on ${table} to anon, authenticated;
        create policy legacy_read on ${table} for select using (true);`);
    }
    await pg.exec(readFileSync('tests/legacy-access.sql', 'utf8'));
    await pg.exec(readFileSync('calzen-stage1.sql', 'utf8'));
    assert.equal((await pg.query('select * from food_logs')).rows.length, 2);
    await pg.exec(`set role authenticated; set app.uid='${a}';
 insert into fitai_diaries values ('${a}',1,'{}');`);
    assert.equal(
      (await pg.query('update fitai_diaries set version=2 where version=1 returning version')).rows.length,
      1,
    );
    assert.equal(
      (await pg.query('update fitai_diaries set version=2 where version=1 returning version')).rows.length,
      0,
    );
    assert.deepEqual((await pg.query('select title from food_logs order by logged_at desc')).rows, [
      { title: 'late' },
      { title: 'early' },
    ]);
    await pg.exec(`set app.uid='${b}'`);
    for (const table of legacy) {
      assert.equal((await pg.query(`select * from ${table} where user_id='${a}'`)).rows.length, 0);
      await assert.rejects(pg.exec(`delete from ${table}`), /permission denied/);
    }
    assert.equal((await pg.query('select * from fitai_diaries')).rows.length, 0);
    assert.equal((await pg.query('update fitai_diaries set version=3 returning version')).rows.length, 0);
    await assert.rejects(pg.exec(`insert into fitai_diaries values ('${a}',1,'{}')`), /row-level security/);
    await assert.rejects(pg.exec(`insert into fitai_diaries values ('${b}',1,'{}')`), /row-level security/);
    await pg.exec(`reset role; update auth.users set email_confirmed_at=now() where id='${b}';
      set role authenticated; insert into fitai_diaries values ('${b}',1,'{}');`);
    assert.deepEqual((await pg.query('select user_id from fitai_diaries')).rows, [{ user_id: b }]);
    for (const change of [
      'email_confirmed_at=null',
      'deleted_at=now()',
      "banned_until=now()+interval '1 day'",
    ]) {
      await pg.exec(`reset role; update auth.users set email_confirmed_at=now(),deleted_at=null,banned_until=null;
        update auth.users set ${change} where id='${b}'; set role authenticated;`);
      assert.equal((await pg.query('select * from fitai_diaries')).rows.length, 0);
      assert.equal((await pg.query('update fitai_diaries set version=3 returning version')).rows.length, 0);
    }
    await pg.exec('set role anon');
    await assert.rejects(pg.exec('select fitai_private.confirmed_user_id()'), /permission denied/);
    for (const table of legacy) await assert.rejects(pg.exec(`select * from ${table}`), /permission denied/);
    await assert.rejects(pg.exec('select * from fitai_diaries'), /permission denied/);
  } finally {
    await pg.close();
  }
});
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
  delete process.env.GEMINI_API_KEY;
  delete process.env.TELEGRAM_BOT_TOKEN;
  const post = (path: string, id?: string) =>
    fetch(base + '/api/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(id ? { Authorization: 'Bearer demo' } : {}) },
      body: JSON.stringify({ id, logs: [] }),
    });
  try {
    for (const path of ['gemini/chat', 'antigravity/preview', 'telegram/notify'])
      assert.equal((await post(path)).status, 401);
    assert.equal((await post('telegram-webhook')).status, 403);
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
