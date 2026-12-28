import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { app } from '../server/app';
import { personal, chartSeries, volume, type GymData, type Exercise } from '../src/lib/training';
test('Training records distinguish time, assistance, volume and an equal-weight rep best', () => {
  const exercises: Exercise[] = ['bar', 'assist', 'time'].map((id) => ({
    id,
    name: id,
    group: 'test',
    equipment: 'test',
    timed: id === 'time',
    assisted: id === 'assist',
  }));
  const data: GymData = {
    plans: [],
    goals: [],
    records: [],
    exercises,
    sessions: [5, 8].map((n, i) => ({
      id: String(i),
      title: 'Test',
      date: '2025-01-01',
      cardio: false,
      minutes: 12,
      distance: 0,
      notes: '',
      sets: exercises.map((e) => ({ exercise: e.id, weight: e.assisted ? 30 - n : 50, reps: n, rir: null })),
    })),
  };
  assert.equal(personal(exercises[0], data).reps, 8);
  assert.equal(personal(exercises[1], data).weight, 22);
  assert.equal(personal(exercises[2], data).reps, 8);
  assert.equal(
    volume(
      data.sessions.flatMap((l) => l.sets),
      new Map(exercises.map((x) => [x.id, x])),
    ),
    650,
  );
  assert.equal(chartSeries(data, exercises[0], 'Объём', 0, '2026-01-01')[0].value, 650);
  assert.equal(chartSeries(data, exercises[1], 'Вес', 0, '2026-01-01')[0].value, 22);
  assert.equal(chartSeries(data, exercises[2], 'Время', 30, '2026-01-01').length, 0);
});
test('Training uses only the authenticated link and never relays the ticket or storage fields', async (t) => {
  Object.assign(process.env, {
    VITE_SUPABASE_URL: 'https://auth.invalid',
    VITE_SUPABASE_ANON_KEY: 'test',
    FITAI_SPORT_KEY: 'test',
    ANTIGRAVITY_URL: 'https://test.vercel.app',
  });
  const request = globalThis.fetch;
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const root = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  let linked = false;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, opts?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/auth/v1/user')
      return Response.json({ id: 'owner', email: 'test@example.invalid', email_confirmed_at: '2025-01-01' });
    const body = JSON.parse(String(opts?.body));
    if (url.pathname === '/rest/v1/rpc/fitai_sport') {
      assert.equal(body.p_data.uid, 'owner');
      assert.equal(body.p_action, 'issue');
      return Response.json({ linked, ticket: 'a'.repeat(64) });
    }
    assert.equal(url.href, 'https://test.vercel.app/internal/training');
    assert.equal(body.ticket, 'a'.repeat(64));
    calls++;
    if (body.input.action === 'finish') return new Response('', { status: 409 });
    return Response.json({
      plans: [],
      sessions: [],
      exercises: [],
      goals: [],
      records: [],
      ticket: body.ticket,
      token: 'private',
    });
  });
  const post = (body: object, auth = true) =>
    request(root + '/api/antigravity/training', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer synthetic' } : {}) },
      body: JSON.stringify(body),
    });
  const load = { action: 'load', date: '2025-01-01' };
  assert.equal((await post(load, false)).status, 401);
  assert.equal((await post({ ...load, uid: 'other' })).status, 400);
  assert.equal((await post(load)).status, 403);
  assert.equal(calls, 0);
  linked = true;
  const reply = await post(load);
  assert.equal(reply.status, 200);
  assert.deepEqual(await reply.json(), { plans: [], sessions: [], exercises: [], goals: [], records: [] });
  assert.equal(
    (
      await post({
        ...load,
        action: 'finish',
        id: 'fitai-' + crypto.randomUUID(),
        title: 'Run',
        notes: '',
        cardio: true,
        distance: 1,
        minutes: 15,
        sets: [],
      })
    ).status,
    409,
  );
  assert.equal(calls, 2);
});
