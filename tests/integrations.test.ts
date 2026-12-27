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
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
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
    await pg.exec('set role anon');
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
