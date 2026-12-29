import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { app } from '../server/app';
import { geminiStatus } from '../server/geminiValidation';
import { keyNames } from '../server/geminiKeys';

test('Local HTTP contracts with simulated Auth, Gemini, Telegram and workout source', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
  });
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const request = globalThis.fetch;
  for (const name of keyNames) delete process.env[name];
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_ENTRY_MODEL;
  Object.assign(process.env, {
    VITE_SUPABASE_URL: 'https://auth.invalid',
    VITE_SUPABASE_ANON_KEY: 'test',
    GEMINI_API_KEY_3: 'synthetic',
    TELEGRAM_BOT_TOKEN: 'test',
    TELEGRAM_WEBHOOK_SECRET: 'local',
    FITAI_APP_URL: 'https://fit.invalid',
    ANTIGRAVITY_URL: 'https://source.invalid',
    ANTIGRAVITY_USERS: JSON.stringify({ demo: 'athlete' }),
  });
  let confirmed = true;
  let answer: unknown;
  let calls = 0;
  let modelPath = '';
  let telegram: any;
  let sourceOwner = 'athlete';
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === 'auth.invalid')
      return Response.json({
        id: 'demo',
        email: 'test@example.invalid',
        email_confirmed_at: confirmed ? '2026-01-01T00:00:00Z' : null,
      });
    if (url.hostname === 'api.telegram.org') {
      telegram = JSON.parse(String(options?.body));
      return Response.json({ ok: true });
    }
    if (url.hostname === 'source.invalid') {
      assert.equal(url.pathname, '/api/logs/athlete');
      assert.equal(options?.method ?? 'GET', 'GET');
      return Response.json(
        Array.from({ length: 60 }, (_, id) => ({
          id,
          user_id: sourceOwner,
          date: '2026-01-01',
          completed: true,
        })),
      );
    }
    assert.equal(url.hostname, 'generativelanguage.googleapis.com');
    modelPath = url.pathname;
    calls++;
    const text = typeof answer === 'string' ? answer : JSON.stringify(answer);
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] });
  });
  const post = (path: string, body: unknown, auth = true) =>
    request(base + '/api/' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': 'local',
        ...(auth ? { Authorization: 'Bearer synthetic' } : {}),
      },
      body: JSON.stringify(body),
    });
  const macros = { proteins_g: 1, fats_g: 0, carbs_g: 13, fiber_g: 2 };
  const meal = { title: 'Яблоко', calories: 52, meal_type: 'snack' };
  const recipe = {
    ...meal,
    macros,
    ingredients: ['100 г яблока'],
    instructions: ['Нарезать'],
    prep_time_mins: 2,
    why_it_fits_goal: 'Перекус',
  };
  const day = {
    day: 'Понедельник',
    workout_name: 'Силовая',
    type: 'strength',
    estimated_calories_burn: 210,
    exercises: [{ name: 'Приседания', sets: 3, reps: '10' }],
  };
  const nutrition = { target_calories: 2000, water_ml: 2000, daily_steps: 8000, macros };
  const schedule = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'].map(
    (name) => ({ ...day, day: name }),
  );
  const workout_plan = { weekly_frequency: 3, focus: 'Сила', schedule };
  const cases: [string, unknown, unknown][] = [
    [
      'parse-text-voice',
      { prompt: 'Съел 100 г яблока' },
      { type: 'food', meal: { ...meal, ...macros }, explanation: 'Пример' },
    ],
    [
      'analyze-food',
      { imagesBase64: ['data:image/jpeg;base64,QQ==', 'data:image/png;base64,QQ=='] },
      {
        ...meal,
        components: [{ name: 'Яблоко', grams: 100, per100: { ...macros, calories: 52 } }],
        confidence: 0.8,
        portionBasis: 'Видно целое яблоко.',
        uncertainty: 'Размер сложно оценить без масштаба.',
      },
    ],
    ['generate-recipe', { targetCalories: 52 }, recipe],
    [
      'fridge-recipe',
      { ingredientsText: 'Яблоко' },
      { suggested_recipes: [recipe], detected_ingredients: ['Яблоко'], ai_fridge_comment: 'Пример' },
    ],
    ['generate-workout', { frequency: 3 }, { nutrition, workout_plan }],
    ['adapt-workout-venue', { currentWorkout: day, targetVenue: 'home' }, day],
    ['chat', { messages: [{ content: 'Привет' }] }, 'Привет'],
    [
      'analyze-day',
      { date: '2026-01-01', meals: [meal] },
      {
        score: '8/10',
        status_title: 'Пример',
        summary: 'Пример',
        pros: [],
        recommendations: [],
        macro_evaluation: 'Пример',
      },
    ],
    [
      'weather-advice',
      { temp: 10, condition: 'Облачно' },
      {
        recommendation_title: 'План',
        recommended_location: 'Дома',
        recommended_workout: 'Йога',
        ai_advice: 'Пример',
        clothing_tip: 'Пример',
      },
    ],
  ];
  for (const [name, body, output] of cases) {
    answer = output;
    const path = 'gemini/' + name;
    assert.equal((await post(path, body, false)).status, 401);
    const res = await post(path, body);
    assert.equal(res.status, 200, name);
    const result = await res.json();
    assert.ok(modelPath.endsWith('/gemini-3.1-flash-lite:generateContent'), name);
    if (name === 'parse-text-voice') {
      assert.equal(result.meal.calories, 52);
    }
    if (name === 'analyze-food') {
      assert.equal(result.title, 'Яблоко');
      assert.equal(result.health_tip, 'Видно целое яблоко.\nРазмер сложно оценить без масштаба.');
    }
  }
  assert.equal(calls, 9);
  answer = { nutrition, workout_plan: { ...workout_plan, schedule: Array(7).fill(day) } };
  assert.equal((await post('gemini/generate-workout', {})).status, 502);
  answer = { workout_plan };
  assert.equal((await post('gemini/generate-workout', {})).status, 502);
  answer = { exercises: [null] };
  assert.equal((await post('gemini/adapt-workout-venue', {})).status, 502);
  answer = {};
  assert.equal((await post('gemini/parse-text-voice', { prompt: 'Тест' })).status, 502);
  assert.equal((await post('gemini/analyze-food', { imageBase64: 'QQ==' })).status, 502);
  assert.equal((await post('gemini/fridge-recipe', {})).status, 400);
  assert.equal((await post('gemini/chat', { data: 'x'.repeat(4_000_000) })).status, 413);
  confirmed = false;
  assert.equal((await post('gemini/chat', {})).status, 401);
  confirmed = true;
  const preview = await (await post('antigravity/preview', { id: 'demo', owner: 'other' })).json();
  assert.equal(preview.length, 50);
  assert.equal(preview[0].calories_unknown, true);
  const log = { id: 'training', date: '2026-03-01', completed: true, user_id: 'athlete' };
  const fromFile = await post('antigravity/preview', { id: 'demo', logs: [log, log] });
  assert.equal(fromFile.status, 200);
  assert.equal((await fromFile.json()).length, 1);
  assert.equal(
    (await post('antigravity/preview', { id: 'demo', logs: [{ ...log, user_id: 'other' }] })).status,
    400,
  );
  assert.equal(
    (await post('antigravity/preview', { id: 'demo', logs: [{ ...log, date: '2026-02-31' }] })).status,
    400,
  );
  const boundary = { id: 'demo', logs: [{ ...log, notes: 'Я' }] };
  const pad = 4_000_000 - Buffer.byteLength(JSON.stringify(boundary));
  for (const [extra, status] of [
    [-1, 200],
    [0, 200],
    [1, 413],
  ]) {
    boundary.logs[0].notes = 'Я' + 'x'.repeat(pad + extra);
    assert.equal((await post('antigravity/preview', boundary)).status, status);
  }
  assert.equal((await post('antigravity/preview', { id: 'demo', logs: [] })).status, 200);
  assert.equal(
    (await post('antigravity/preview', { id: 'demo', logs: [log, { ...log, user_id: 'other' }] })).status,
    400,
  );
  sourceOwner = 'other';
  assert.equal((await post('antigravity/preview', { id: 'demo' })).status, 502);
  for (const text of ['/start', '/stats', '/water', '/fasting', '/steps', '/workout', '/food', '/coach']) {
    assert.equal(
      (await post('telegram-webhook', { message: { text, chat: { id: 123, type: 'private' } } })).status,
      200,
    );
    const button = telegram.reply_markup.inline_keyboard[0][0];
    const url = new URL(button.web_app.url);
    assert.equal(url.origin, 'https://fit.invalid');
    assert.equal(
      url.searchParams.get('fitai'),
      (
        {
          '/steps': 'steps',
          '/water': 'water',
          '/workout': 'schedule',
          '/stats': 'stats',
          '/food': 'add',
          '/coach': 'coach',
        } as Record<string, string>
      )[text] ?? null,
    );
    assert.match(telegram.text, /<blockquote>/);
    assert.ok(['primary', 'success'].includes(button.style));
    assert.doesNotMatch(telegram.text, /123/);
  }
  for (let i = 0; i < 16; i++) await post('gemini/chat', {});
  assert.equal((await post('gemini/chat', {})).status, 429);
});
test('Provider failures preserve retry semantics without exposing error text', () => {
  for (const status of [429, 503, 504]) assert.equal(geminiStatus({ status }), status);
  assert.equal(geminiStatus(new Error('request timeout')), 504);
});
