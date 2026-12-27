import { test, expect } from '@playwright/test';
test('Telegram login, read CalZen, save water, import, native back and reload', async ({ page }) => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'fit@example.org',
    aud: 'authenticated',
    role: 'authenticated',
  };
  let row: any = null;
  let wrong = true;
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/*', async (r) => {
    const url = new URL(r.request().url());
    if (url.hostname === 'telegram.org')
      return r.fulfill({
        contentType: 'text/javascript',
        body: `
      window.Telegram={WebApp:{initData:'test',ready(){document.documentElement.dataset.ready='true'},expand(){},
        isVersionAtLeast:()=>true,BackButton:{
          show(){},hide(){},onClick(f){window.addEventListener('tg-back',f)},offClick(f){window.removeEventListener('tg-back',f)}
        }}};
    `,
      });
    if (url.hostname === 'demo.invalid') {
      const json = (data: any) => r.fulfill({ json: data });
      if (url.pathname === '/auth/v1/user') return json(user);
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
          { id: 'ag:1:2', title: 'Пробежка', duration_minutes: 20, date: '2026-01-01', calories_burned: 100 },
        ],
      });
    }
    return r.continue();
  });
  await page.goto('/#tgWebAppVersion=8.0');
  await page.getByPlaceholder('Почта аккаунта CalZen').fill(user.email);
  await page.locator('[type=password]').fill('example');
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await expect(page.getByText(/Не удалось войти/)).toBeVisible();
  wrong = false;
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.getByTitle('Добавить 250 мл').click();
  await expect.poll(() => row?.payload?.meals?.[0]?.id).toBe('old');
  await expect.poll(() => Object.values(row.payload.water)).toContain(250);
  await page
    .getByText(/График тренировок/)
    .first()
    .click();
  await page.getByText('Импорт из Antigravity.me').click();
  await page.getByText('Проверить сервер').click();
  await page.getByText(/Добавить в дневник \(1\)/).click();
  await expect.poll(() => row.payload.workouts.length).toBe(1);
  await page.getByText('Проверить сервер').click();
  await expect(page.getByText(/Новых завершённых тренировок нет/)).toBeVisible();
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
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByText(/Проанализировать еду/)).toHaveCount(0);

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
