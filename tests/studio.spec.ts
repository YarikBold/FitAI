import { test, expect, type Route, type Page } from '@playwright/test';
async function openDiary(page: Page) {
  const user = {
    user_metadata: { display_name: process.env.FITAI_TEST_NAME || 'Test' },
    id: '00000000-0000-4000-8000-000000000001',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    email: 'fit@example.invalid',
    aud: 'authenticated',
    role: 'authenticated',
  };
  let row: any = null;
  let wrong = true;
  let expired = false;
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const service = async (r: Route) => {
    const url = new URL(r.request().url());
    if (url.hostname === 'telegram.org')
      return r.fulfill({
        contentType: 'text/javascript',
        body: `
      window.Telegram={WebApp:{initData:'test',ready(){document.documentElement.dataset.ready='true'},expand(){},
        onEvent(name,f){window.addEventListener('tg-'+name,f)},offEvent(name,f){window.removeEventListener('tg-'+name,f)},
        isVersionAtLeast:()=>true,BackButton:{
          show(){},hide(){},onClick(f){window.addEventListener('tg-back',f)},offClick(f){window.removeEventListener('tg-back',f)}
        }}};
    `,
      });
    if (url.hostname === 'demo.invalid') {
      const json = (data: any) => r.fulfill({ json: data });
      if (url.pathname === '/auth/v1/user')
        return expired ? r.fulfill({ status: 401, json: { message: 'Expired' } }) : json(user);
      if (url.pathname === '/auth/v1/token') {
        if (wrong) return r.fulfill({ status: 400, json: { message: 'Invalid login credentials' } });
        return json({
          user,
          token_type: 'bearer',
          access_token: 'test',
          refresh_token: 'refresh',
          expires_in: 3600,
        });
      }
      if (url.pathname === '/rest/v1/fitai_diaries') {
        if (r.request().method() !== 'GET') row = r.request().postDataJSON();
        return json(row ? [row] : []);
      }
      if (url.pathname === '/rest/v1/food_logs')
        return json([{ title: 'Яблоко', id: 'old', date: '2026-01-01', calories: 50 }]);
      return json([]);
    }
    if (url.hostname !== '127.0.0.1') return r.abort();
    if (url.pathname === '/api/gemini/analyze-food') {
      expect(r.request().headers().authorization).toBe('Bearer test');
      const [image] = r.request().postDataJSON().imagesBase64;
      expect(image.startsWith('data:image/jpeg;base64,')).toBe(true);
      return r.fulfill({
        json: {
          title: 'Тестовый завтрак',
          meal_type: 'breakfast',
          calories: 200,
          macros: { proteins_g: 10, fats_g: 8, carbs_g: 22, fiber_g: 2 },
          confidence: 0.9,
          health_score: 7,
          health_tip: 'Тест',
        },
      });
    }

    if (url.pathname === '/api/antigravity/preview') {
      expect(r.request().headers().authorization).toBe('Bearer test');
      return r.fulfill({
        json: [
          {
            id: 'ag:1:3',
            type: 'strength',
            title: 'Жим',
            duration_minutes: 45,
            date: '2025-12-31',
            calories_unknown: true,
            calories_burned: 0,
          },
          {
            id: 'ag:1:2',
            type: 'cardio',
            title: 'Пробежка',
            duration_minutes: 20,
            date: '2026-01-01',
            calories_burned: 100,
          },
        ],
      });
    }
    return r.continue();
  };
  await page.context().route('**/*', service);
  await page.goto('/#tgWebAppVersion=8.0');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/login.png' });
  await page.getByPlaceholder('Почта аккаунта CalZen').fill(user.email);
  await page.locator('[type=password]').fill('example');
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await expect(page.getByText(/Не удалось войти/)).toBeVisible();
  wrong = false;
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTitle('Добавить 250 мл')).toBeVisible();
  return {
    service,
    errors,
    user,
    getRow: () => row,
    expire: () => {
      expired = true;
    },
    write: (value: any) => {
      row = value;
    },
  };
}

test('Telegram, empty diary, selective import, two devices and offline conflict', async ({ page }) => {
  const { service, errors, user, getRow, write } = await openDiary(page);
  await page.getByTitle('Добавить 250 мл').click();
  await expect.poll(() => getRow()?.payload?.meals).toEqual([]);
  await expect.poll(() => Object.values(getRow().payload.water)).toContain(250);
  expect(getRow().payload.profile.name).toBe(user.user_metadata.display_name);
  for (const key of ['meals', 'weights', 'workouts', 'notes', 'favorites', 'fasting_logs'])
    expect(getRow().payload[key]).toEqual([]);
  expect(getRow().payload.steps).toEqual({});
  await page
    .getByText(/График тренировок/)
    .first()
    .click();
  await page.getByText('Импорт из Antigravity.me').click();
  await page.getByText('Проверить сервер').click();
  await page.getByLabel('Начиная с').fill('2026-01-01');
  await expect(page.getByText(/Добавить в дневник .0/)).toBeDisabled();
  await page.getByRole('checkbox', { name: /Пробежка/ }).check();
  await expect(page.getByRole('checkbox', { name: /Жим/ })).toHaveCount(0);
  if (process.env.FITAI_SCREENSHOTS)
    await page
      .locator('details')
      .filter({ hasText: 'Импорт из Antigravity.me' })
      .screenshot({ path: process.env.FITAI_SCREENSHOTS + '/import.png' });
  await page.getByText(/Добавить в дневник \(1\)/).click();
  await expect.poll(() => getRow().payload.workouts.length).toBe(1);
  await page.getByText('Проверить сервер').click();
  await expect(page.getByRole('checkbox', { name: /Пробежка/ })).toHaveCount(0);
  await page.getByLabel('Начиная с').fill('2025-12-31');
  await expect(page.getByText(/Расход неизвестен/)).toBeVisible();
  expect(getRow().payload.workouts.map((w: any) => w.id)).toEqual(['ag:1:2']);
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByTitle('Добавить 250 мл')).toBeVisible();
  await page.getByTitle('Добавить запись').click();
  await page.getByText('Галерея', { exact: true }).click();
  await page
    .locator('input[type=file][accept="image/*"]')
    .first()
    .setInputFiles('public/android-chrome-192x192.png');
  await expect(page.getByText(/Проанализировать еду/)).toBeVisible();
  await page.getByText(/Проанализировать еду/).click();
  await expect(page.locator('input[value="Тестовый завтрак"]')).toBeVisible();
  await page.getByLabel('ккал', { exact: true }).fill('240');
  expect(getRow().payload.meals).toEqual([]);
  if (process.env.FITAI_SCREENSHOTS)
    await page
      .getByRole('group', { name: /Оценка приблизительная/ })
      .screenshot({ path: process.env.FITAI_SCREENSHOTS + '/estimate.png' });
  await page.getByText('Сохранить в дневник', { exact: true }).click();
  await expect.poll(() => getRow().payload.meals[0]?.calories).toBe(240);
  await expect(page.getByText(/Проанализировать еду/)).toHaveCount(0);

  const device = await page.context().browser()!.newContext({ serviceWorkers: 'block' });
  try {
    await device.route('**/*', service);
    const second = await device.newPage();
    await second.goto(new URL('/', page.url()).href);
    await second.getByPlaceholder('Почта аккаунта CalZen').fill(user.email);
    await second.locator('[type=password]').fill('example');
    await second.getByRole('button', { name: 'Войти в аккаунт' }).click();
    await expect(second.getByText('Тестовый завтрак', { exact: true }).first()).toBeVisible();
    await second.getByTitle('Удалить', { exact: true }).first().click();
    await expect.poll(() => getRow().payload.meals.length).toBe(0);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByText('Тестовый завтрак', { exact: true })).toHaveCount(0);
  } finally {
    await device.close();
  }
  await page.context().setOffline(true);
  await expect(page.getByText('Офлайн', { exact: true })).toBeVisible();
  await page.getByTitle('Добавить 250 мл').click();
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.endsWith('_pending'))))
    .toBe(true);
  write({ ...getRow(), version: getRow().version + 1, payload: { ...getRow().payload, workouts: [] } });
  await page.context().setOffline(false);
  await expect(page.getByText(/Две версии дневника/)).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByText('Принять облачную').click();
  await expect(page.getByText(/Две версии дневника/)).toHaveCount(0);
  expect(getRow().payload.workouts).toEqual([]);
  await page.reload();
  await expect(page.getByTitle('Добавить 250 мл')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Guest diary stays local and has no access to the private workout feed', async ({ page }) => {
  const external: string[] = [];
  await page.route('**/*', async (r) => {
    if (r.request().url().startsWith('http://127.0.0.1:39149/')) return r.continue();
    if (r.request().url().includes('rest/v1/') || r.request().url().includes('telegram.org/js'))
      external.push('external');
    return r.abort();
  });
  await page.goto('/');
  await page.getByText('Открыть демо без входа').click();
  await page.getByTitle('Добавить 250 мл').click();
  await page
    .getByText(/График тренировок/)
    .first()
    .click();
  await expect(page.getByText('Импорт из Antigravity.me')).toHaveCount(0);
  await page.getByTitle('Выйти из аккаунта').click();
  await expect(page.getByText('Открыть демо без входа')).toBeVisible();
  expect(external).toEqual([]);
});

for (const type of ['invite', 'recovery']) {
  test('Isolated password setup via ' + type, async ({ page }) => {
    const user = { id: 'test', email: 'test@example.org', email_confirmed_at: '2026-01-01T00:00:00Z' };
    const requests: string[] = [];
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1') return route.continue();
      if (url.hostname !== 'demo.invalid') return route.abort();
      requests.push(url.pathname);
      if (url.pathname === '/auth/v1/verify') {
        expect(route.request().postDataJSON().type).toBe(type);
        return route.fulfill({
          json: {
            user,
            access_token: 'test',
            refresh_token: 'refresh',
            token_type: 'bearer',
            expires_in: 3600,
          },
        });
      }
      if (url.pathname === '/auth/v1/user') return route.fulfill({ json: user });
      return route.fulfill({ status: 204 });
    });
    await page.goto('/#type=' + type + '&token_hash=synthetic');
    await page.getByLabel(/Новый пароль/).fill('example-12345');
    await page.getByLabel(/Повторите пароль/).fill('example-12345');
    await page.getByText('Установить пароль').click();
    await expect(page.getByRole('status')).toContainText('Пароль установлен');
    expect(requests.slice(0, 2)).toEqual(['/auth/v1/verify', '/auth/v1/user']);
    expect(page.url()).not.toContain('token_hash');
    expect(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('auth-token')))).toBe(
      false,
    );
  });
}

test('Mini App theme, safe area, text correction, native close and expired session', async ({ page }) => {
  const { getRow, expire, errors } = await openDiary(page);
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--tg-content-safe-area-inset-top', '24px');
    window.Telegram!.WebApp!.colorScheme = 'dark';
    window.dispatchEvent(new Event('tg-themeChanged'));
  });
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('.fitai-frame')).toHaveCSS('padding-top', '24px');
  await page.route('**/api/gemini/parse-text-voice', (r) =>
    r.fulfill({
      json: {
        type: 'food',
        explanation: 'Оценка',
        meal: {
          title: 'Яблоко',
          calories: 52,
          proteins_g: 1,
          fats_g: 0,
          carbs_g: 13,
          fiber_g: 2,
          meal_type: 'snack',
        },
      },
    }),
  );
  const open = async () => {
    await page.getByTitle('Добавить запись').click();
    await page.getByText('Текст или голос', { exact: true }).click();
  };
  await open();
  const text = page.getByPlaceholder(/Съел 200г/);
  await text.fill('Съел 100 г яблока');
  await page.getByText('Распознать через ИИ').click();
  await expect(page.getByLabel('Название блюда')).toHaveValue('Яблоко');
  await text.fill('Съел 150 г яблока');
  await expect(page.getByText('Подтвердить и добавить')).toHaveCount(0);
  await page.getByText('Распознать через ИИ').click();
  await page.getByLabel('ккал', { exact: true }).fill('78');
  expect(getRow()).toBeNull();
  await page.getByText('Подтвердить и добавить').click();
  await expect.poll(() => getRow()?.payload?.meals?.[0]?.calories).toBe(78);
  await expect(text).toHaveCount(0);
  await open();
  await expect(text).toHaveValue('');
  await expect(page.getByLabel('Название блюда')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(text).toHaveCount(0);
  expire();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-activated')));
  await expect(page.getByPlaceholder('Почта аккаунта CalZen')).toBeVisible();
  await expect(page.getByText('Яблоко', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Photo scanner rejects broken files, recovers after quota errors and discards stale results', async ({
  page,
}) => {
  const { getRow, errors } = await openDiary(page);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => Promise.reject(new Error('Permission denied')),
      },
    }),
  );
  await page.getByTitle('Добавить запись').click();
  await page.getByText('Камера', { exact: true }).click();
  await page.getByText('Сделать фото', { exact: true }).click();
  await expect(page.getByText(/Камера недоступна/)).toBeVisible();
  const files = page.locator('input[accept="image/*"][multiple]').first();
  await files.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('invalid') });
  await expect(page.getByText(/Не удалось прочитать снимок/)).toBeVisible();
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 900;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  await files.setInputFiles([
    { name: 'large.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') },
    {
      name: 'test.png',
      mimeType: 'image/png',
      buffer: (await import('node:fs')).readFileSync('public/android-chrome-192x192.png'),
    },
  ]);
  await expect(page.getByText(/Загруженные фото \(2 из 10/)).toBeVisible();
  await expect
    .poll(() => page.getByAltText('Food photo 1').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1280);
  await page.setViewportSize({ width: 812, height: 375 });
  await expect(page.getByAltText('Food photo 2')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.route('**/api/gemini/analyze-food', (r) => r.fulfill({ status: 429, body: 'limited' }), {
    times: 1,
  });
  await page.getByText(/Проанализировать еду/).click();
  await expect(page.getByText(/Слишком много запросов/)).toBeVisible();
  await page.getByText(/Проанализировать еду/).click();
  await expect(page.getByText('Сохранить в дневник', { exact: true })).toBeVisible();
  await page.getByLabel('Удалить фото 1', { exact: true }).click();
  await expect(page.getByText('Сохранить в дневник', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Проанализировать еду/)).toBeVisible();
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Telegram notifications require opt-in for this launch and stop after disabling', async ({ page }) => {
  // Keep the five-hour food reminder out of this permission check in every time zone.
  await page.clock.setFixedTime(await page.evaluate(() => new Date().setHours(10, 0, 0, 0)));
  let deliveries = 0;
  await page.route('**/api/telegram/notify', (r) => {
    expect(r.request().headers().authorization).toBe('Bearer test');
    expect(r.request().postDataJSON().initData).toBe('test');
    expect(r.request().postDataJSON()).not.toHaveProperty('chat_id');
    expect(r.request().postDataJSON().text).toContain('FitAI на связи');
    deliveries++;
    return r.fulfill({ json: { ok: true } });
  });
  const { errors } = await openDiary(page);
  await page.getByTitle('Профиль и настройки').click();
  const enable = page.getByRole('button', { name: 'Включить и проверить' });
  await expect(enable).toBeVisible();
  expect(deliveries).toBe(0);
  await enable.click();
  await expect(page.getByText('Тестовое сообщение отправлено.')).toBeVisible();
  await page.getByRole('button', { name: 'Отключить', exact: true }).click();
  await expect(page.getByText('Напоминания отключены.')).toBeVisible();
  expect(deliveries).toBe(1);
  await enable.click();
  await expect(page.getByText('Тестовое сообщение отправлено.')).toBeVisible();
  await page.reload();
  await page.getByTitle('Профиль и настройки').click();
  await expect(enable).toBeVisible();
  expect(deliveries).toBe(2);
  expect(errors).toEqual([]);
});
