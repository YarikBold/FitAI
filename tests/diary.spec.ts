import { test, expect, type Page } from '@playwright/test';

const password = 'test-account-only';
const errors: string[] = [];
const day = (page: Page) =>
  page.request
    .get('/api/sync/get')
    .then((r) => r.json())
    .then((j) => j.data);
async function register(page: Page, name: string) {
  await page.goto('/');
  await page.getByText('Создать новый профиль').click();
  await page.getByPlaceholder('ваш_email@example.com').fill(name);
  await page.locator('[type=password]').fill(password);
  await page.getByText('Создать профиль', { exact: true }).click();
  await expect(page.getByTitle('Добавить запись')).toBeVisible();
}
async function add(page: Page, name: string) {
  await page.getByTitle('Добавить запись').click();
  await page.getByText(name, { exact: true }).last().click();
}
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.route('https://geocoding-api.open-meteo.com/**', (r) =>
    r.fulfill({ json: { results: [{ latitude: 55, longitude: 37 }] } }),
  );
  await page.route('https://api.open-meteo.com/**', (r) =>
    r.fulfill({ json: { current: { temperature_2m: 13, weather_code: 3 } } }),
  );
});
test.afterEach(() => expect(errors).toEqual([]));

test('mobile layout, manual meal, favorites, steps, water and dates', async ({ page }) => {
  await register(page, 'diary');
  expect(await page.locator('header').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await expect(page.getByTitle('Добавить 250 мл')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/diary.png', fullPage: true });
  await add(page, 'Ввести еду вручную');
  await page.getByPlaceholder('Например, омлет').fill('Тестовый омлет');
  await page.locator('[name=calories]').fill('251');
  await page.getByText('Сохранить блюдо').click();
  await expect(page.getByText('Тестовый омлет')).toBeVisible();
  await page.getByTitle('Добавить в избранное', { exact: true }).click();
  await expect(page.getByTitle('Уже в избранном')).toBeVisible();
  await page.getByTitle('Добавить 250 мл').click({ clickCount: 3 });
  await page.getByText('Шаги', { exact: true }).click();
  await page.getByPlaceholder('0', { exact: true }).fill('3210');
  await page.getByText('Сохранить', { exact: true }).click();
  await expect.poll(async () => Object.values((await day(page)).steps)).toEqual([3210]);
  await page.getByTitle('Предыдущая неделя').click();
  await expect(page.getByText('Тестовый омлет')).toHaveCount(0);
  await page.getByTitle('Добавить 250 мл').click();
  await expect.poll(async () => Object.values((await day(page)).water).sort()).toEqual([250, 750]);
  await page.reload();
  await expect(page.getByText('Тестовый омлет')).toBeVisible();
  await page.getByTitle('Удалить', { exact: true }).click();
  await expect.poll(async () => (await day(page)).meals).toEqual([]);
});

test('notes and accounts are separate after logout and reload', async ({ page }) => {
  await register(page, 'user.one');
  await page.getByTitle('Заметки').click();
  await page.getByText('Новая', { exact: true }).click();
  await page.getByPlaceholder('Заголовок заметки').fill('Моя запись');
  await page.getByPlaceholder('Текст заметки...').fill('Разминка');
  await page.getByText('Сохранить', { exact: true }).click();
  await expect.poll(async () => (await day(page))?.notes.length).toBe(1);
  await page.reload();
  await page.getByTitle('Выйти из аккаунта').click();
  await expect(page.getByText('Создать новый профиль')).toBeVisible();
  await register(page, 'user-one');
  expect(await day(page)).toBeNull();
  await page.getByTitle('Заметки').click();
  await expect(page.getByText('Моя запись')).toHaveCount(0);
});

test('weight, workout, schedule and venue persist on selected date', async ({ page }) => {
  await register(page, 'workouts');
  await add(page, 'Записать вес');
  await page.getByRole('spinbutton').fill('81.5');
  await page.getByText('Сохранить замер').click();
  await expect.poll(async () => (await day(page))?.profile.weight_kg).toBe(81.5);
  await page.getByTitle('Предыдущая неделя').click();
  await page
    .getByText(/График тренировок/)
    .first()
    .click();
  await page.getByText('Среда', { exact: true }).last().click();
  await page.getByText('Дома', { exact: true }).first().click();
  await expect.poll(async () => (await day(page)).profile.workout_plan.schedule[1].venue).toBe('home');
  await page.getByRole('button', { name: /Записать .* за / }).click();
  await expect.poll(async () => (await day(page)).workouts.length).toBe(1);
  const data = await day(page);
  expect(new Date(data.workouts[0].date + 'T12:00:00').getDay()).toBe(3);
  await page
    .getByText(/Дневник питания/)
    .first()
    .click();
  await add(page, 'Записать тренировку');
  await page.getByText('Записать вручную').click();
  await page.getByText('Записать тренировку', { exact: true }).last().click();
  await expect.poll(async () => (await day(page)).workouts.length).toBe(2);
});

test('Antigravity preview filters repeats and leaves calories unknown', async ({ page }) => {
  await register(page, 'import');
  await page
    .getByText(/График тренировок/)
    .first()
    .click();
  await page.getByText('Импорт из Antigravity.me').click();
  await page.getByText('Проверить сервер').click();
  await expect(page.getByText(/Связь с сервером не настроена/)).toBeVisible();
  const file = {
    name: 'logs.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify([
        {
          user_id: 'example',
          id: 's1',
          date: '2025-03-05',
          completed: true,
          display_title: 'Бег',
          total_duration_minutes: 25,
        },
      ]),
    ),
  };
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByText('Добавить в дневник (1)').click();
  await expect.poll(async () => (await day(page))?.workouts.length).toBe(1);
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText(/Новых завершённых/)).toBeVisible();
  await page
    .getByText(/Дневник питания/)
    .first()
    .click();
  await expect(page.getByText('ккал не указаны')).toBeVisible();
});

test('weather, missing AI key and fridge tab', async ({ page }) => {
  await register(page, 'weather');
  await expect(page.getByText('+13°C')).toBeVisible();
  await page.getByText('Подобрать тренировку по погоде').click();
  await expect(page.getByText(/GEMINI_API_KEY/)).toBeVisible();
  await add(page, 'Что в холодильнике?');
  await expect(page.getByPlaceholder(/Или введите вручную/)).toBeVisible();
});

test('session enforcement, wrong password, stale writes and logout', async ({ request }) => {
  expect((await request.get('/api/sync/get')).status()).toBe(401);
  const creds = { email: 'private', password };
  expect((await request.post('/api/auth', { data: { ...creds, register: true } })).ok()).toBeTruthy();
  const { id } = await (await request.get('/api/sync/get')).json();
  const { DEFAULT_PROFILE } = await import('../src/lib/storage');
  const data = {
    profile: { ...DEFAULT_PROFILE, user_id: 'private' },
    meals: [],
    workouts: [],
    weights: [],
    notes: [],
    favorites: [],
    water: {},
    steps: {},
  };
  const save = () => request.post('/api/sync/save', { data: { id, version: 0, data } });
  expect((await save()).status()).toBe(200);
  expect((await save()).status()).toBe(409);
  expect((await request.post('/api/logout')).ok()).toBeTruthy();
  expect((await request.post('/api/auth', { data: { ...creds, password: 'different' } })).status()).toBe(401);
  expect((await request.get('/api/sync/get')).status()).toBe(401);
  expect((await request.post('/api/auth', { data: creds })).ok()).toBeTruthy();
  expect((await (await request.get('/api/sync/get')).json()).version).toBe(1);
});

test('draft survives a failed save and retries when the network returns', async ({ page }) => {
  await register(page, 'offline');
  await page.route('**/api/sync/save', (route) => route.abort());
  await page.getByTitle('Добавить 250 мл').click();
  await expect(page.getByText(/Не сохранено/)).toBeVisible();
  expect(await day(page)).toBeNull();
  await page.unroute('**/api/sync/save');
  await page.reload();
  await expect.poll(async () => Object.values((await day(page))?.water || {})).toEqual([250]);
});

test('legacy browser data is imported once, then server edits take priority', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('calzen_u_legacy_profile', JSON.stringify({ user_id: 'legacy', name: 'Архив' }));
    localStorage.setItem('calzen_u_legacy_water_2025-03-05', '650');
    localStorage.setItem(
      'calzen_u_legacy_notes',
      JSON.stringify([{ id: 'n', title: 'Заметка', content: 'Тест' }]),
    );
  });
  await register(page, 'legacy');
  await expect.poll(async () => (await day(page))?.notes.length).toBe(1);
  expect((await day(page)).water['2025-03-05']).toBe(650);
  await page.evaluate(() => localStorage.setItem('calzen_u_legacy_notes', '[]'));
  await page.reload();
  await page.getByTitle('Заметки').click();
  await expect(page.getByText('Заметка', { exact: true })).toBeVisible();
});

test('profile targets, city and manual goal survive a refresh on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await register(page, 'desktop');
  await page.getByTitle('Профиль и цели').click();
  await page.getByPlaceholder('Москва').fill('Казань');
  await page.locator('select').nth(1).selectOption('gain');
  await page.getByLabel('Шагов в день').fill('7200');
  await page.getByLabel('Вода (мл)').fill('2200');
  await page.getByText('Сохранить', { exact: true }).click();
  await expect.poll(async () => (await day(page))?.profile.goal).toBe('gain');
  await page.reload();
  await expect(page.getByText('Казань', { exact: true })).toBeVisible();
  await expect(page.getByText('из 2200 мл')).toBeVisible();
  expect((await day(page)).profile.daily_steps).toBe(7200);
});

test('gallery upload, mocked scan, thumbnail and resetting the next scan', async ({ page }) => {
  await register(page, 'gallery');
  await page.route('**/api/gemini/analyze-food', (r) =>
    r.fulfill({
      json: {
        title: 'Яблоко',
        meal_type: 'snack',
        calories: 55,
        macros: { proteins_g: 1, fats_g: 0, carbs_g: 13, fiber_g: 2 },
        confidence: 0.9,
        health_score: 8,
        health_tip: 'Пример',
      },
    }),
  );
  await add(page, 'Галерея');
  const buffer = await page.locator('header').screenshot();
  await page.locator('input[type=file]').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer });
  await page.getByText(/Проанализировать еду/).click();
  await page.getByText('Сохранить в дневник').click();
  await expect.poll(async () => (await day(page))?.meals[0].health_score).toBe(8);
  expect((await day(page)).meals[0].photo_url).toMatch(/^data:image\/jpeg/);
  await add(page, 'Галерея');
  await expect(page.getByText('Сохранить в дневник')).toHaveCount(0);
});

test('all AI routes and Supabase report missing configuration clearly', async ({ request }) => {
  await request.post('/api/auth', { data: { email: 'settings', password, register: true } });
  const { id } = await (await request.get('/api/sync/get')).json();
  for (const name of [
    'chat',
    'generate-recipe',
    'fridge-recipe',
    'analyze-food',
    'parse-text-voice',
    'generate-workout',
    'analyze-day',
    'weather-advice',
  ]) {
    const result = await request.post('/api/gemini/' + name, { data: {} });
    expect(result.status()).toBe(503);
    expect((await result.json()).error).toContain('GEMINI_API_KEY');
  }
  expect(
    (
      await request.post('/api/export/supabase', {
        data: { id, profile: { user_id: 'settings' }, summary: {}, date: '2025-01-01' },
      })
    ).status(),
  ).toBe(503);
});
