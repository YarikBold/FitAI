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
        isVerticalSwipesEnabled:true,
        disableVerticalSwipes(){this.isVerticalSwipesEnabled=false},
        enableVerticalSwipes(){throw Error('FitAI must never enable content swipes to minimize')},
setHeaderColor(c){document.documentElement.dataset.header=c},setBottomBarColor(c){document.documentElement.dataset.bar=c},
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
    if (url.pathname === '/api/telegram/session') return r.fulfill({ json: { tag: 'test-pair' } });
    if (url.pathname === '/api/health') return r.fulfill({ json: { telegramNotifications: true } });
    if (url.pathname === '/api/gemini/analyze-food') {
      expect(r.request().headers().authorization).toBe('Bearer test');
      const [image] = r.request().postDataJSON().imagesBase64;
      expect(image.startsWith('data:image/jpeg;base64,')).toBe(true);
      return r.fulfill({
        json: {
          title: 'Тестовый завтрак',
          components: [
            {
              name: 'Омлет',
              grams: 200,
              per100: { calories: 100, proteins_g: 5, fats_g: 4, carbs_g: 11, fiber_g: 1 },
            },
          ],
          meal_type: 'breakfast',
          calories: 200,
          macros: { proteins_g: 10, fats_g: 8, carbs_g: 22, fiber_g: 2 },
          confidence: 0.9,
          health_score: 7,
          health_tip: 'Тест',
        },
      });
    }

    if (url.pathname === '/api/antigravity/feed') return r.fulfill({ json: { linked: false } });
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
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(page.viewportSize()!.width);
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

test('Desktop Telegram opens windowed once, keeps the diary compact and leaves phones expanded', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'telegram.org')
      return route.fulfill({
        contentType: 'text/javascript',
        body: `
        const params = new URLSearchParams(location.hash.slice(1));
        const root = document.documentElement;
        const log = name => root.dataset.calls = (root.dataset.calls || '') + name;
        window.Telegram = { WebApp: {
          platform: params.get('tgWebAppPlatform'),
          isFullscreen: params.has('tgWebAppFullscreen'),
          isVersionAtLeast: v => Number(params.get('tgWebAppVersion')) >= Number(v),
          exitFullscreen(){ log('exit '); },
          ready(){ log('ready '); },
          expand(){ log('expand '); },
          BackButton:{show(){},hide(){},onClick(){},offClick(){}},
          onEvent(name,f){window.addEventListener('tg-'+name,f)},
          offEvent(name,f){window.removeEventListener('tg-'+name,f)}
        }};
      `,
      });
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  const root = page.locator('html');
  const open = async (platform: string, full: boolean, version = '8.0') => {
    await page.goto(
      '/?launch=' +
        platform +
        '#tgWebAppPlatform=' +
        platform +
        '&tgWebAppVersion=' +
        version +
        (full ? '&tgWebAppFullscreen=1' : ''),
    );
    await expect(root).toHaveAttribute('data-telegram', /desktop|true/);
  };
  await page.setViewportSize({ width: 1366, height: 768 });
  await open('tdesktop', true);
  await expect(root).toHaveAttribute('data-calls', 'exit ready ');
  await page.getByText('Открыть демо без входа').click();
  const column = page.locator('.fitai-scroll');
  await expect(column).toHaveCSS('max-width', '480px');
  for (const width of [1366, 440]) {
    await page.setViewportSize({ width, height: 680 });
    const box = (await column.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(480);
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(12);
    expect(await column.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.getByTitle('Добавить запись').click();
    await expect(page.locator('.fit-sheet')).toBeVisible();
    await closeAddMenu(page);
  }
  await page.evaluate(() => window.dispatchEvent(new Event('tg-activated')));
  await expect(root).toHaveAttribute('data-calls', 'exit ready ');
  await open('macos', false);
  await expect(root).toHaveAttribute('data-calls', 'ready ');
  await open('tdesktop', true, '7.7');
  await expect(root).toHaveAttribute('data-calls', 'ready ');
  for (const platform of ['ios', 'android']) {
    await open(platform, true);
    await expect(root).toHaveAttribute('data-calls', /^ready (expand )+$/);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await page.getByText('Открыть демо без входа').click();
  await expect(column).toHaveCSS('max-width', '984px');
  await expect(page.locator('.fit-bot').first()).toHaveAttribute(
    'href',
    'https://t.me/fitai_67Bot/fitai?mode=compact',
  );
  expect(errors).toEqual([]);
});

test('Launch logo paints before the app and honours Telegram colours and reduced motion', async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/src/main.tsx*', async (route) => {
    await gate;
    await route.continue();
  });
  await page.route('https://telegram.org/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.Telegram = { WebApp: {
        isVerticalSwipesEnabled:true,
        disableVerticalSwipes(){this.isVerticalSwipesEnabled=false},
        ready() {
          document.body.dataset.swipesAtReady = String(this.isVerticalSwipesEnabled);
          document.body.dataset.signals = String(Number(document.body.dataset.signals || 0) + 1);
        },
        BackButton:{show(){},hide(){},onClick(){},offClick(){}},
        expand() {}, isVersionAtLeast() { return true }
      }}`,
    }),
  );
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const theme = encodeURIComponent(JSON.stringify({ bg_color: '#10151a' }));
  const logo = page.locator('#fit-launch');
  try {
    await page.goto('/#tgWebAppVersion=8.0&tgWebAppThemeParams=' + theme, { waitUntil: 'commit' });
    await expect(page.locator('body')).toHaveAttribute('data-signals', '1');
    await expect(page.locator('body')).toHaveAttribute('data-swipes-at-ready', 'false');
    await expect(logo).toBeVisible();
    await expect(logo).toHaveCSS('background-color', 'rgb(14, 25, 23)');
    await expect(logo.locator('.flame')).toHaveCSS('animation-name', 'none');
    await expect(logo.locator('.retry')).toBeHidden();
    await logo.locator('.retry').evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
    await expect(logo.getByRole('button')).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByPlaceholder('Почта аккаунта CalZen')).toBeVisible();
  await expect(logo).toBeHidden();
  await expect(page.locator('.fit-login h1 .flame')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('body')).toHaveAttribute('data-signals', '1');
});

test('Launch logo stays animated during verification and yields to the diary', async ({ page }) => {
  const { errors } = await openDiary(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://demo.invalid/auth/v1/user*', async (route) => {
    await gate;
    await route.fallback();
  });
  const logo = page.locator('#fit-launch');
  const checking = page.waitForRequest('https://demo.invalid/auth/v1/user*');
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await checking;
    await expect(logo).toBeVisible();
    await expect(logo.locator('.flame')).toHaveCSS('animation-name', 'fit-breathe');
    await expect(page.locator('.fitai-frame')).toHaveCount(0);
    await expect(page.getByText('Проверяем вход…')).toHaveCount(0);
    if (process.env.FITAI_SCREENSHOTS)
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/splash.png' });
  } finally {
    release();
  }
  await expect(page.getByTitle('Добавить 250 мл')).toBeVisible();
  await expect(logo).toBeHidden();
  await expect(logo.locator('.flame')).toHaveCSS('animation-play-state', 'paused');
  const flame = page.locator('.fit-brand .flame');
  await expect(flame).toHaveCSS('animation-name', 'fit-breathe');
  await expect(flame).toHaveCSS('animation-play-state', 'running');
  await expect(flame.locator('.heart')).toHaveCSS('animation-name', 'fit-flicker');
  await expect(flame.locator('.ember')).toHaveCount(2);
  const transform = () => flame.evaluate((el) => getComputedStyle(el).transform);
  await expect.poll(transform).not.toBe(await transform());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(flame).toHaveCSS('animation-name', 'none');
  await expect(flame.locator('.heart')).toHaveCSS('animation-name', 'none');
  expect(errors).toEqual([]);
});

async function closeAddMenu(page: Page) {
  const menu = page.getByRole('dialog', { name: 'Добавить в дневник' });
  await expect(menu).toBeVisible();
  await menu.getByLabel('Закрыть карточку').click();
  await expect(menu).toHaveCount(0);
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
  await page.getByTitle('График тренировок').first().click();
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
  const mealTitle = page.getByRole('textbox', { name: 'Название блюда', exact: true });
  await expect(mealTitle).toBeVisible();
  await expect(mealTitle).toHaveValue('Тестовый завтрак');
  await page.getByLabel('ккал', { exact: true }).fill('240');
  expect(getRow().payload.meals).toEqual([]);
  if (process.env.FITAI_SCREENSHOTS)
    await page
      .getByRole('group', { name: /Оценка приблизительная/ })
      .screenshot({ path: process.env.FITAI_SCREENSHOTS + '/estimate.png' });
  await page.getByText('Сохранить в дневник', { exact: true }).click();
  await expect.poll(() => getRow().payload.meals[0]?.calories).toBe(240);
  await expect(page.getByText(/Проанализировать еду/)).toHaveCount(0);
  await closeAddMenu(page);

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

async function slideSwitch(page: Page, label: string, from: number, to: number) {
  const bar = page.getByRole('navigation', { name: label });
  const active = page.locator('main.fit-main');
  const tab = await active.getAttribute('data-tab');
  const buttons = bar.getByRole('button');
  await buttons.nth(from).hover();
  const start = (await buttons.nth(from).boundingBox())!;
  const end = (await buttons.nth(to).boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 10 });
  await expect(bar.locator('.fit-lens-window')).toBeVisible();
  const width = (selector: string) => bar.locator(selector).evaluate((el) => el.clientWidth);
  await expect.poll(() => width('.fit-lens-window')).toBeLessThan(Math.min(96, start.width * 0.96));
  await expect(buttons.nth(from)).toHaveAttribute('aria-pressed', 'true');
  await expect(buttons.nth(to)).toHaveAttribute('data-hovered', 'true');
  if (process.env.FITAI_SCREENSHOTS) {
    await page.waitForTimeout(330);
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/switch-' + label + '.png' });
  }
  await page.mouse.up();
  await expect(buttons.nth(to)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => width('.glass-selection')).toBeGreaterThan(end.width - 2);
  await expect(bar.locator('.fit-lens-window')).toBeHidden();
  await expect(active).toHaveAttribute('data-tab', tab!);
}

test('Glass switches keep coach notes and recipe fields independent of page swipes', async ({ page }) => {
  const { errors } = await openDiary(page);
  await page.getByTitle('Тёмная тема').click();
  await page.getByTitle('ИИ-Тренер').click();
  await slideSwitch(page, 'Разделы тренера', 0, 1);
  await page.getByText('Новая', { exact: true }).click();
  await page.getByPlaceholder('Заголовок заметки').fill('Черновик');
  await slideSwitch(page, 'Разделы тренера', 1, 0);
  await page
    .getByRole('navigation', { name: 'Разделы тренера' })
    .getByRole('button', { name: 'Заметки' })
    .click();
  await expect(page.getByPlaceholder('Заголовок заметки')).toHaveValue('Черновик');
  await page.getByTitle('Добавить запись').click();
  await page.locator('[data-entry-key="recipe"]').click();
  await page.getByLabel('Калории на порцию').fill('530');
  await slideSwitch(page, 'Подбор рецепта', 0, 1);
  await page.getByLabel('Список продуктов').fill('Киви');
  await slideSwitch(page, 'Подбор рецепта', 1, 0);
  await expect(page.getByLabel('Калории на порцию')).toHaveValue('530');
  await page.getByLabel('Закрыть рецепты').click();
  await closeAddMenu(page);
  expect(errors).toEqual([]);
});

test('Native gym keeps sets, charts and retry in the Mini App', async ({ page }, info) => {
  const { errors, getRow } = await openDiary(page);
  const exercise = {
    id: 'a',
    name: 'Жим штанги лёжа',
    group: 'chest',
    equipment: 'barbell',
    last: { weight: 50, reps: 8, rir: 2 },
  };
  const sessions: any[] = [40, 45, 42.5, 50].reverse().map((weight, i) => ({
    id: String(i),
    date: '2025-01-0' + (5 - i),
    title: 'Грудь и руки',
    minutes: 37,
    distance: 0,
    sets: [{ exercise: 'a', weight, reps: 8, rir: 2 }],
  }));
  const data = {
    plans: [
      {
        id: 'p',
        name: 'Силовая программа',
        schedule: [1, 3],
        active: true,
        entries: [
          { day: 1, exercise: 'a', sets: 3, target: '6–8', rest: 90 },
          { day: 1, exercise: 'b', sets: 2, target: '30 сек', rest: 60 },
        ],
      },
    ],
    exercises: [exercise, { id: 'b', name: 'Планка', timed: true, group: 'core' }],
    sessions,
    records: [],
    goals: [],
  };
  let saved: any;
  await page.route('**/api/antigravity/feed', (r) => r.fulfill({ json: { linked: true, workouts: [] } }));
  await page.route('**/api/antigravity/training', (r) => {
    const body = r.request().postDataJSON();
    expect(r.request().headers().authorization).toBe('Bearer test');
    if (body.action === 'load') return r.fulfill({ json: data });
    if (body.action === 'suggest') return r.fulfill({ json: { weight: 55, reps: 8 } });
    if (!saved) {
      saved = body;
      return r.fulfill({ status: 503, json: {} });
    }
    expect(body).toEqual(saved);
    sessions.unshift(body);
    return r.fulfill({ json: { saved: body.id } });
  });
  const shot = async (name: string) => {
    if (process.env.FITAI_SCREENSHOTS && info.project.name === 'chromium') {
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/gym-' + name + '.png' });
    }
  };
  const sport = () => page.getByTitle('График тренировок').click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await sport();
  await expect(button('Начать тренировку')).toBeVisible();
  await shot('home');
  await page.getByTitle('Тёмная тема').click();
  await shot('dark');
  await expect.poll(() => getRow()?.payload?.profile?.is_dark_mode).toBe(true);
  const diaryBefore = structuredClone(getRow());
  await slideSwitch(page, 'Разделы спорта', 0, 1);
  await expect(page.getByText('Личные рекорды')).toBeVisible();
  await expect(page.getByLabel('Дата на графике')).toHaveValue('3');
  await button('Объём').click();
  await expect(page.locator('.gym-num')).toHaveText('400 кг');
  await shot('chart');
  await button('Упражнение для графика').click();
  await expect(page.getByRole('option', { name: 'Жим штанги лёжа', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await button('Зал').click();
  await page.setViewportSize({ width: 320, height: 740 });
  await button('Начать тренировку').click();
  const weight = page.getByLabel('Вес 1', { exact: true });
  await expect(weight).toHaveValue('50');
  await weight.fill('52,5');
  await button('Подход 1').first().click();
  await expect(page.locator('.gym-rest')).toBeVisible();
  await shot('sets');
  await button('Рассчитать следующий подход').click();
  await page.getByText('Подставить 55 кг × 8 в подход 2').click();
  await expect(page.getByLabel('Вес 2', { exact: true })).toHaveValue('55');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.reload();
  await sport();
  await button('Продолжить тренировку').click();
  await expect(weight).toHaveValue('52,5');
  await expect(button('Подход 1').first()).toHaveAttribute('aria-pressed', 'true');
  await button('Завершить тренировку').click();
  await button('Сохранить в дневник').click();
  await expect(page.getByText(/Нет подтверждения от сервера/)).toBeVisible();
  await button('Проверить и повторить').click();
  await expect(page.getByText(/Новый рекорд/)).toBeVisible();
  expect(saved.sets).toEqual([{ exercise: 'a', weight: 52.5, reps: 8, rir: 2 }]);
  await button('Журнал').click();
  await page.locator('.gym details summary').first().click();
  await expect(page.locator('.gym details').first()).toContainText('52,5 кг × 8');
  await button('Повторить').click();
  await expect(weight).toHaveValue('52.5');
  await button('Добавить упражнение').click();
  await page.getByPlaceholder('Поиск по названию').fill('план');
  await page.getByText('Планка', { exact: true }).click();
  await expect(page.getByLabel('Секунды 1')).toBeVisible();
  expect(getRow()).toEqual(diaryBefore);
  expect(errors).toEqual([]);
});

test('Add workout previews a linked plan, starts and resumes a single session', async ({
  page,
  browserName,
}) => {
  const { errors, user, getRow } = await openDiary(page);
  const key = 'fitai_training_v1_' + user.id;
  const draft = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
  const writes: any[] = [];
  const exercises = ['Жим штанги лёжа', 'Разведение гантелей в стороны', 'Тяга блока', 'Сгибание рук'].map(
    (name, i) => ({
      name,
      id: 'e' + i,
      group: i === 0 ? 'chest' : 'arms',
      last: { weight: 20, reps: 8, rir: null },
    }),
  );
  const entries = exercises.map((e, i) => ({
    day: 2,
    exercise: e.id,
    sets: 3,
    target: '6–8',
    rest: 60,
    weight: i === 0 ? 42.5 : 15,
  }));
  const data = {
    plans: [
      {
        id: 'p',
        name: 'Силовая программа',
        schedule: [],
        active: true,
        entries: [{ ...entries[0], day: 1, weight: 25 }, ...entries],
      },
    ],
    exercises,
    sessions: [],
    goals: [],
    records: [],
  };
  await page.route('**/api/antigravity/feed', (r) => r.fulfill({ json: { linked: true, workouts: [] } }));
  await page.route('**/api/antigravity/training', (r) => {
    const body = r.request().postDataJSON();
    if (body.action === 'load') return r.fulfill({ json: data });
    writes.push(body);
    return r.fulfill({ json: { saved: body.id } });
  });
  const card = page.locator('.fit-entry-card');
  const launch = async () => {
    await page.getByTitle('Добавить запись').click();
    await page.locator('[data-entry-key=workout]').click();
    await expect(card.locator('.gym-launch')).toBeVisible();
  };
  await page.setViewportSize({ width: 320, height: 680 });
  await page.reload();
  await page.getByTitle('Тёмная тема').click();
  await launch();
  await card.getByText('День 2', { exact: true }).click();
  await expect(card.getByText('42,5 кг')).toBeVisible();
  if (process.env.FITAI_SCREENSHOTS) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/linked-' + browserName + '.png' });
  }
  await card.getByText('Ещё 1', { exact: true }).click();
  await expect(card.getByText('Сгибание рук')).toBeVisible();
  await expect(
    card.locator('.fit-entry-content').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).resolves.toBeLessThanOrEqual(1);
  await page.getByLabel('К способам записи').click();
  await expect(card).toHaveCount(0);
  expect(await draft()).toBeNull();
  await page.locator('[data-entry-key=workout]').click();
  await card.getByText('День 2', { exact: true }).click();
  await card.getByText('Начать тренировку').click();
  await expect(card).toHaveCount(0);
  const weight = page.getByLabel('Вес 1', { exact: true }).first();
  await expect(weight).toHaveValue('42.5');
  await weight.fill('45');
  const btn = (name: string) => page.getByRole('button', { name, exact: true }).first();
  await btn('Подход 1').click();
  const stored = await draft();
  expect(stored).toMatchObject({ plan: 'p', day: 2 });
  await page.reload();
  await launch();
  await card.getByText('Продолжить тренировку').click();
  await expect(weight).toHaveValue('45');
  await expect(btn('Подход 1')).toHaveAttribute('aria-pressed', 'true');
  expect((await draft()).id).toBe(stored.id);
  expect(writes).toEqual([]);
  await btn('Завершить тренировку').click();
  await btn('Сохранить в дневник').click();
  await expect.poll(draft).toBeNull();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    action: 'finish',
    id: stored.id,
    day: 2,
    plan: 'p',
    sets: [{ weight: 45 }],
  });
  expect(getRow()?.payload.workouts || []).toEqual([]);
  expect(errors).toEqual([]);
});

test('Unlinked workout preserves manual edits and never requests Antigravity training', async ({
  page,
  browserName,
}) => {
  const { errors, getRow } = await openDiary(page);
  let requests = 0;
  await page.route('**/api/antigravity/training', (r) => {
    requests++;
    return r.abort();
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByTitle('Добавить запись').click();
  await page.locator('[data-entry-key=workout]').click();
  const card = page.locator('.fit-entry-card');
  await expect(card.getByText('Antigravity')).toHaveCount(0);
  await card.getByText('Таймер отдыха').click();
  expect(
    await card.locator('.fit-entry-content').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await card.getByText('Вручную', { exact: true }).click();
  await card.getByLabel('Название активности').fill('Бассейн');
  await card.getByLabel('Время, мин').fill('40');
  await card.getByLabel('Расход, ккал').fill('215');
  await card.getByText('ИИ-план', { exact: true }).click();
  await card.getByText('Вручную', { exact: true }).click();
  if (process.env.FITAI_SCREENSHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({
      path: process.env.FITAI_SCREENSHOTS + '/manual-workout-' + browserName + '.png',
    });
  }
  await card.getByRole('button', { name: 'Записать тренировку' }).click();
  await expect
    .poll(() => getRow()?.payload.workouts)
    .toMatchObject([{ title: 'Бассейн', duration_minutes: 40, calories_burned: 215 }]);
  expect(requests).toBe(0);
  expect(errors).toEqual([]);
});

test('Weekly workout selector stays within a narrow viewport', async ({ page }) => {
  await openDiary(page);
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByTitle('График тренировок').click();
  const strip = page.getByRole('group', { name: 'Дни тренировок' });
  const buttons = strip.getByRole('button');
  await expect(buttons).toHaveCount(7);
  await buttons.last().click();
  await expect(buttons.last()).toHaveAttribute('aria-pressed', 'true');
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() =>
      strip.evaluate((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth),
    )
    .toBe(true);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/week-small.png' });
});

test('Guest diary stays local and has no access to the private workout feed', async ({ page, baseURL }) => {
  const external: string[] = [];
  await page.route('**/*', async (r) => {
    if (new URL(r.request().url()).origin === new URL(baseURL!).origin) return r.continue();
    if (r.request().url().includes('rest/v1/') || r.request().url().includes('telegram.org/js'))
      external.push('external');
    return r.abort();
  });
  await page.goto('/');
  await page.getByText('Открыть демо без входа').click();
  await page.getByTitle('Добавить 250 мл').click();
  await page.getByTitle('График тренировок').first().click();
  await expect(page.getByText('Импорт из Antigravity.me')).toHaveCount(0);
  await page.getByTitle('Выйти из аккаунта').click();
  await expect(page.getByText('Открыть демо без входа')).toBeVisible();
  expect(external).toEqual([]);
});

for (const type of ['invite', 'recovery']) {
  test('Isolated password setup via ' + type, async ({ page }) => {
    const user = { id: 'test', email: 'test@example.org', email_confirmed_at: '2026-01-01T00:00:00Z' };
    const requests: string[] = [];
    let used = false;
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1') return route.continue();
      if (url.hostname !== 'demo.invalid') return route.abort();
      requests.push(url.pathname);
      if (url.pathname === '/auth/v1/verify') {
        expect(route.request().postDataJSON().type).toBe(type);
        if (used || route.request().postDataJSON().token_hash === 'expired') {
          return route.fulfill({ status: 403, json: { code: 'otp_expired', message: 'Expired' } });
        }
        used = true;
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
    const follow = async (token: string) => {
      await page.goto('about:blank');
      await page.goto('/#type=' + type + '&token_hash=' + token);
      await page.getByLabel(/Новый пароль/).fill('example-12345');
      await page.getByLabel(/Повторите пароль/).fill('example-12345');
      await page.getByText('Установить пароль').click();
    };
    await follow('expired');
    await expect(page.getByRole('status')).toContainText('срок действия ссылки');
    expect(requests).toEqual(['/auth/v1/verify']);
    requests.length = 0;
    await follow('synthetic');
    await expect(page.getByRole('status')).toContainText('Пароль установлен');
    expect(requests.slice(0, 2)).toEqual(['/auth/v1/verify', '/auth/v1/user']);
    await expect.poll(() => requests).toContain('/auth/v1/logout');
    await follow('synthetic');
    await expect(page.getByRole('status')).toContainText('срок действия ссылки');
    expect(requests.filter((path) => path === '/auth/v1/user')).toHaveLength(1);
    expect(page.url()).not.toContain('token_hash');
    expect(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('auth-token')))).toBe(
      false,
    );
  });
}

test('Mini App theme, safe area, text correction, native close and expired session', async ({ page }) => {
  const { getRow, expire, errors } = await openDiary(page);
  await page.getByTitle('Выбрать дату').click();
  await page.getByTitle('Предыдущая неделя').click();
  const expectedDate = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  });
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
  const text = page.getByLabel('Что записать в дневник');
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
  await closeAddMenu(page);
  await page.route('**/api/gemini/analyze-day', (r) => {
    const { date, meals } = r.request().postDataJSON();
    expect(date).toBe(expectedDate);
    expect(meals).toEqual([
      {
        title: 'Яблоко',
        meal_type: 'snack',
        calories: 78,
        proteins_g: 1,
        fats_g: 0,
        carbs_g: 13,
        fiber_g: 2,
      },
    ]);
    return r.fulfill({
      json: {
        score: '8/10',
        status_title: 'Анализ завершён',
        summary: 'Дневной рацион',
        pros: [],
        recommendations: [],
        macro_evaluation: 'Пример',
      },
    });
  });
  await page.getByText('Проанализировать день с ИИ').click();
  await expect(page.getByText('Анализ завершён')).toBeVisible();
  await page.getByLabel('Закрыть анализ дня').click();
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
  await expect(page.locator('.portion-scale')).toHaveCount(0);
  await expect(page.locator('.portion-name')).toHaveText('Омлет200 ккал');
  await page.getByLabel('Омлет, г').fill('150');
  await expect(page.getByLabel('ккал', { exact: true })).toHaveValue('150');
  await expect(page.getByLabel('Белки, г', { exact: true })).toHaveValue('7.5');
  await page.getByLabel('Удалить фото 1', { exact: true }).click();
  await expect(page.getByText('Сохранить в дневник', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Проанализировать еду/)).toBeVisible();
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Telegram opt-in restores silently only for the same verified pair and survives a reload', async ({
  page,
}) => {
  // Keep the five-hour food reminder out of this permission check in every time zone.
  await page.clock.setFixedTime(await page.evaluate(() => new Date().setHours(10, 0, 0, 0)));
  let deliveries = 0;
  await page.route('**/api/telegram/notify', (r) => {
    expect(r.request().headers().authorization).toBe('Bearer test');
    expect(r.request().postDataJSON().initData).toBe('test');
    expect(r.request().postDataJSON()).not.toHaveProperty('chat_id');
    expect(r.request().postDataJSON().text).toContain('FitAI на связи');
    deliveries++;
    return r.fulfill({ json: { ok: true, tag: 'test-pair' } });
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
  const disable = page.getByRole('button', { name: 'Отключить', exact: true });
  await expect(disable).toBeVisible();
  expect(deliveries).toBe(2);
  await page.route('**/api/telegram/session', (r) => r.fulfill({ json: { tag: 'other-pair' } }));
  await page.reload();
  await page.getByTitle('Профиль и настройки').click();
  await expect(enable).toBeVisible();
  await page.unroute('**/api/telegram/session');
  await page.reload();
  await page.getByTitle('Профиль и настройки').click();
  await disable.click();
  await page.reload();
  await page.getByTitle('Профиль и настройки').click();
  await expect(enable).toBeVisible();
  expect(deliveries).toBe(2);
  await expect(page.locator('#notification-permission-banner')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Telegram header keeps cloud status clear of controls on small screens', async ({ page }) => {
  const { errors } = await openDiary(page);
  const header = page.locator('header').filter({ has: page.getByTitle('Профиль и настройки') });
  await expect(header.getByText('В облаке')).toBeVisible();
  for (const width of [320, 360, 375, 390, 430, 480, 1024]) {
    await page.setViewportSize({ width, height: 812 });
    await expect(header.locator('.fit-brand .flame')).toBeVisible();
    if (width === 320 && process.env.FITAI_SCREENSHOTS)
      await header.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/brand-small.png' });
    await expect
      .poll(() =>
        header.evaluate((h) => {
          const rects = Array.from(h.querySelectorAll('button, a'), (el) =>
            el.getBoundingClientRect(),
          ).filter((r) => r.width > 0);
          return (
            rects.length >= 5 &&
            rects.every(
              (r, i) => r.left >= 0 && r.right <= innerWidth && (!i || r.left >= rects[i - 1].right),
            )
          );
        }),
      )
      .toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/header.png' });
  await header.getByTitle('Тёмная тема').click();
  await expect(header.locator('.fit-brand')).toHaveCSS('color', 'rgb(237, 248, 238)');
  await expect(page.locator('.fitai-scroll')).toHaveCSS('background-color', 'rgb(14, 25, 23)');
  await expect(header.locator('.fit-brand .flame')).toBeVisible();
  if (process.env.FITAI_SCREENSHOTS)
    await header.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/brand-dark.png' });
  await header.getByTitle('Статус синхронизации').click();
  await expect(page.getByRole('dialog', { name: 'Синхронизация' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Glass menu grows out of add, reverses on dismissal and respects reduced motion', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  const add = page.getByTitle('Добавить запись');
  const menu = page.locator('.fit-menu-layer');
  const toggle = menu.getByRole('button', { name: 'Закрыть карточку' });
  const panel = menu.locator('.fit-sheet');
  const original = (await add.boundingBox())!;
  await add.click();
  await expect(toggle).toBeVisible();
  await expect(menu.locator('.fit-choices button')).toHaveCount(11);
  const geometry = await panel.evaluate((el) => {
    const surface = el
      .getAnimations()
      .find((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => k.translate !== undefined))!;
    const rects = [0, 0.32, 1].map((progress) => {
      surface.currentTime = progress * Number(surface.effect!.getTiming().duration);
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    });
    surface.finish();
    return rects;
  });
  for (const rect of [geometry[0], (await toggle.boundingBox())!]) {
    expect(Math.abs(rect.x - original.x)).toBeLessThan(2);
    expect(Math.abs(rect.y - original.y)).toBeLessThan(2);
    expect(Math.abs(rect.width - original.width)).toBeLessThan(2);
    expect(Math.abs(rect.height - original.height)).toBeLessThan(2);
  }
  expect(geometry[1].height).toBeGreaterThan(geometry[0].height);
  expect(geometry[1].height).toBeLessThan(geometry[2].height);
  await toggle.click();
  await expect(menu).toHaveCount(0);
  await expect(add).toBeFocused();
  await add.click();
  await page.mouse.click(15, 80);
  await expect(menu).toHaveCount(0);
  await add.click();
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const grab = (await menu.locator('.fit-grab').boundingBox())!;
  await page.mouse.move(180, grab.y + 12);
  await page.mouse.down();
  await page.mouse.move(180, grab.y + 34, { steps: 4 });
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeLessThan(geometry[2].height);
  await page.mouse.up();
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeCloseTo(geometry[2].height, 0);
  await page.mouse.move(180, grab.y + 12);
  await page.mouse.down();
  await page.mouse.move(180, grab.y + 150, { steps: 10 });
  await page.mouse.up();
  await expect(menu).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await add.click();
  await expect(toggle).toBeVisible();
  expect(
    await panel.evaluate((el) =>
      el
        .getAnimations()
        .some((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => k.translate !== undefined)),
    ),
  ).toBe(false);
  await toggle.click();
  await expect(menu).toHaveCount(0);
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Compact editors keep measurements editable without saving on dismissal', async ({
  page,
  browserName,
}) => {
  const { getRow, errors } = await openDiary(page);
  if (browserName === 'webkit') {
    await page.getByTitle('Тёмная тема').click();
    await expect.poll(() => getRow()?.payload?.profile?.is_dark_mode).toBe(true);
  }
  const before = structuredClone(getRow());
  await page.setViewportSize({ width: 320, height: 550 });
  await page.getByTitle('Добавить запись').click();
  const card = page.locator('.fit-entry-card');
  for (const action of ['water', 'weight', 'voice', 'favorites', 'recipe', 'fridge']) {
    await page.locator('[data-entry-key="' + action + '"]').click();
    await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
    if (action === 'weight') {
      const input = card.getByLabel('Вес за выбранный день (кг)');
      await input.fill('86');
      await card.getByLabel('Добавить 100 г').click();
      await expect(input).toHaveValue('86.1');
      const ruler = (await card.locator('.weight-ruler').boundingBox())!;
      await page.mouse.move(ruler.x + 180, ruler.y + 16);
      await page.mouse.down();
      await page.mouse.move(ruler.x + 90, ruler.y + 16, { steps: 10 });
      await page.mouse.up();
      await expect(input).toHaveValue('87.1');
    }
    if (action === 'water') {
      const input = card.getByLabel('Выпито за день, мл');
      await card.getByText('500 мл', { exact: true }).click();
      await expect(input).toHaveValue('500');
      await card.getByText('Сбросить').click();
      await expect(input).toHaveValue('');
      await input.fill('1250');
    }
    await expect
      .poll(() => card.locator('.fit-entry-content').evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1);
    if (process.env.FITAI_SCREENSHOTS) {
      await page.waitForTimeout(500);
      await page.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/small-' + browserName + '-' + action + '.png',
      });
    }
    await page.getByLabel('К способам записи').click();
    await expect(card).toHaveCount(0);
  }
  await closeAddMenu(page);
  expect(getRow()).toEqual(before);
  expect(errors).toEqual([]);
});

test('All eleven add tiles open in place and return to the same button without recording', async ({
  page,
  browserName,
}) => {
  const { getRow, errors } = await openDiary(page);
  if (browserName === 'webkit') {
    await page.getByTitle('Тёмная тема').click();
    await expect.poll(() => getRow()?.payload?.profile?.is_dark_mode).toBe(true);
  }
  const before = structuredClone(getRow());
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByTitle('Добавить запись').click();
  const menu = page.locator('.fit-menu-layer');
  const card = menu.locator('.fit-entry-card');
  const actions = [
    'camera',
    'gallery',
    'voice',
    'manual',
    'favorites',
    'recipe',
    'fridge',
    'workout',
    'weight',
    'water',
    'steps',
  ];
  for (const [i, action] of actions.entries()) {
    if (action === 'water') await page.setViewportSize({ width: 320, height: 505 });
    const tile = menu.locator('[data-entry-key="' + action + '"]');
    await tile.scrollIntoViewIfNeeded();
    const scroll = await menu.locator('.fit-sheet-scroll').evaluate((e) => e.scrollTop);
    await tile.click();
    await expect(card).toHaveAttribute('data-action', action);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(menu.locator('.fit-sheet')).toHaveAttribute('inert', '');
    const start = await card.evaluate((el) => {
      const effect = el
        .getAnimations()
        .find((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => k.translate !== undefined));
      return effect && (effect.effect as KeyframeEffect).getKeyframes()[0].scale;
    });
    expect(start).toBeTruthy();
    await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
    const rect = (await card.boundingBox())!;
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.y + rect.height).toBeLessThan(page.viewportSize()!.height);
    expect(
      await card.locator('.fit-entry-content').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    if (process.env.FITAI_SCREENSHOTS)
      await page.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/entry-' + browserName + '-' + action + '.png',
      });
    if (i % 5 === 0) await menu.getByLabel('К способам записи').click();
    else if (i % 5 === 1) await page.keyboard.press('Escape');
    else if (i % 5 === 2) await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
    else if (i % 5 === 3) await page.mouse.click(4, 5);
    else
      await card
        .getByRole('button', { name: /^Закрыть/ })
        .first()
        .click();
    await expect(card).toHaveCount(0);
    await expect(tile).toBeFocused();
    expect(await menu.locator('.fit-sheet-scroll').evaluate((e) => e.scrollTop)).toBe(scroll);
  }
  await closeAddMenu(page);
  expect(getRow()).toEqual(before);
  expect(errors).toEqual([]);
});

test('The menu and editor crossfade continuously into the original tile', async ({ page }) => {
  const { errors } = await openDiary(page);
  await page.getByTitle('Добавить запись').click();
  const tile = page.locator('[data-entry-key="voice"]');
  await tile.click();
  const card = page.locator('.fit-entry-card');
  const target = (await tile.boundingBox())!;
  const frames = await card.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((effect) => effect.finished));
    const dialog = el.closest('dialog')!;
    const menu = dialog.querySelector('.fit-sheet')!;
    dialog.querySelector<HTMLButtonElement>('.fit-menu-toggle')!.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const effects = [...el.getAnimations({ subtree: true }), ...menu.getAnimations()];
    const samples = [0, 0.3, 0.65, 0.9, 0.99].map((progress) => {
      for (const effect of effects) {
        effect.pause();
        effect.currentTime = progress * Number(effect.effect!.getTiming().duration);
      }
      const { x, y, width, height } = el.getBoundingClientRect();
      return {
        x,
        y,
        width,
        height,
        glass: Number(getComputedStyle(el).opacity),
        menu: Number(getComputedStyle(menu).opacity),
      };
    });
    effects.forEach((effect) => effect.play());
    return samples;
  });
  expect(frames[0].menu).toBe(0);
  expect(frames[1].menu).toBeGreaterThan(0);
  expect(frames[1].menu).toBeLessThan(0.8);
  expect(frames[2].glass).toBeLessThan(1);
  expect(frames[2].glass).toBeGreaterThan(0.25);
  expect(frames[3].menu).toBeCloseTo(1);
  expect(frames[4].glass).toBeLessThan(0.02);
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(frames[4][key] - target[key])).toBeLessThan(1);
  }
  await expect(tile).toBeFocused();
  await closeAddMenu(page);
  expect(errors).toEqual([]);
});

test('Telegram yields vertical swipes across tabs, nested sheets and resume', async ({ page }) => {
  const { errors, getRow } = await openDiary(page);
  const add = page.getByTitle('Добавить запись');
  const menu = page.locator('.fit-menu-layer');
  const enabled = () => page.evaluate(() => window.Telegram!.WebApp!.isVerticalSwipesEnabled);
  expect(await enabled()).toBe(false);
  const nav = page.locator('.fit-nav');
  for (const title of ['График тренировок', 'Графики прогресса', 'ИИ-Тренер', 'Дневник']) {
    await nav.getByTitle(title).click();
    await expect(nav.getByTitle(title)).toHaveAttribute('aria-current', 'page');
    expect(await enabled()).toBe(false);
  }
  await add.click();
  await expect(menu).toBeVisible();
  expect(await enabled()).toBe(false);
  await page.locator('[data-entry-key="voice"]').click();
  await page.evaluate(() => {
    window.Telegram!.WebApp!.isVerticalSwipesEnabled = true;
    window.dispatchEvent(new Event('tg-activated'));
  });
  expect(await enabled()).toBe(false);
  const pull = async (selector: string) => {
    const grip = page.locator(selector);
    await grip.hover();
    const rect = (await grip.boundingBox())!;
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + 132, { steps: 8 });
    expect(await enabled()).toBe(false);
    await page.mouse.up();
  };
  await pull('.fit-entry-card .fit-grab');
  await expect(menu.locator('.fit-entry-card')).toHaveCount(0);
  expect(await enabled()).toBe(false);
  await pull('.fit-sheet .fit-grab');
  await expect(menu).toHaveAttribute('data-closing', 'true');
  expect(await enabled()).toBe(false);
  await expect(menu).toHaveCount(0);
  expect(await enabled()).toBe(false);

  await page.evaluate(() => {
    window.Telegram!.WebApp!.isVerticalSwipesEnabled = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await enabled()).toBe(false);
  await add.click();
  await closeAddMenu(page);
  expect(await enabled()).toBe(false);
  await page.evaluate(() => {
    const sdk = window.Telegram!.WebApp!;
    sdk.isVerticalSwipesEnabled = true;
    sdk.isVersionAtLeast = (version) => Number(version) < 7.7;
    window.dispatchEvent(new Event('tg-activated'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await add.click();
  await expect(menu).toBeVisible();
  expect(await enabled()).toBe(true);
  await closeAddMenu(page);
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Glass follows a short pull, rebounds past rest and can be pulled again without losing input', async ({
  page,
}) => {
  const { errors } = await openDiary(page);
  await page.getByTitle('Добавить запись').click();
  const tile = page.locator('[data-entry-key="voice"]');
  await tile.click();
  const card = page.locator('.fit-entry-card');
  const text = card.locator('textarea');
  await text.fill('яблоко');
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const rest = (await card.boundingBox())!;
  const x = rest.x + rest.width / 2;
  await page.mouse.move(x, rest.y + 13);
  await page.mouse.down();
  await page.mouse.move(x, rest.y + 55, { steps: 6 });
  const held = (await card.boundingBox())!;
  expect(held.y - rest.y).toBeGreaterThan(35);
  expect(held.y - rest.y).toBeLessThan(45);
  expect(held.height).toBeLessThan(rest.height - 12);
  expect(held.width).toBeLessThan(rest.width);
  await page.mouse.up();
  const bounce = await card.evaluate(async (el) => {
    let min = Infinity;
    for (let n = 0; n < 90; n++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      min = Math.min(min, el.getBoundingClientRect().top);
      if (!el.getAnimations().some((a) => a.id === 'glass-pull')) break;
    }
    return min;
  });
  expect(bounce).toBeLessThan(rest.y - 1);
  await expect.poll(async () => (await card.boundingBox())!.y).toBeCloseTo(rest.y, 0);
  await expect(text).toHaveValue('яблоко');
  const title = (await card.locator('h2').boundingBox())!;
  await page.mouse.move(title.x + 5, title.y + 5);
  await page.mouse.down();
  await page.mouse.move(title.x + 5, title.y + 132, { steps: 10 });
  expect((await card.boundingBox())!.y).toBeGreaterThan(rest.y + 65);
  await page.mouse.up();
  await expect(tile).toBeFocused();
  await closeAddMenu(page);
  expect(errors).toEqual([]);
});

test('Pulling menu tiles and editor actions never taps them or saves a draft', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  const drag = async (selector: string, distance: number) => {
    const target = page.locator(selector);
    await target.hover();
    const rect = (await target.boundingBox())!;
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2 + distance, { steps: 10 });
    await page.mouse.up();
  };
  await page.getByTitle('Добавить запись').click();
  const menu = page.locator('.fit-menu-layer');
  const card = page.locator('.fit-entry-card');
  const tile = '[data-entry-key="water"]';
  await drag(tile, 16);
  await expect(card).toHaveCount(0);
  await expect
    .poll(() =>
      menu.locator('.fit-sheet').evaluate((el) => el.getAnimations().some((a) => a.id === 'glass-pull')),
    )
    .toBe(false);
  await page.locator(tile).click();
  await card.getByLabel('Добавить 500 мл').click();
  await drag('.fit-entry-card .editor-action', 14);
  await expect(card.getByLabel('Выпито за день, мл')).toHaveValue('500');
  await drag('.meter-caption', 130);
  await expect(card).toHaveCount(0);
  await expect(page.locator(tile)).toBeFocused();
  await page.locator('[data-entry-key=manual]').click();
  await card.locator('.fit-choice').click();
  await drag('.fit-picker [role=option]:nth-child(2)', 124);
  await expect(page.locator('.fit-picker')).toHaveCount(0);
  await expect(card.locator('.fit-choice')).toHaveText('Завтрак');
  await drag('.fit-entry-card .editor-badge', 130);
  await expect(card).toHaveCount(0);
  await drag('[data-entry-key="camera"]', 130);
  await expect(menu).toHaveCount(0);
  await page.locator('.fit-stat').getByText('Вода', { exact: true }).click();
  await drag('.meter-caption', 130);
  await expect(page.locator('.meter-caption')).toHaveCount(0);
  await page.getByTitle('Записать шаги').click();
  await drag('.step-dial p', 130);
  await expect(page.locator('.fit-sheet')).toHaveCount(0);
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Finger scrolls stay native until a fresh downward pull at the top', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native touch injection uses Chromium');
  const { getRow, errors } = await openDiary(page);
  const input = await page.context().newCDPSession(page);
  async function swipe(x: number, y: number, dy: number, dx = 0, cancel = false) {
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x: number, y: number) =>
      input.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 1 }],
      });
    await send('touchStart', x, y);
    for (let n = 1; n <= 10; n++) await send('touchMove', x + (dx * n) / 10, y + (dy * n) / 10);
    await send(cancel ? 'touchCancel' : 'touchEnd', x + dx, y + dy);
  }
  await page.setViewportSize({ width: 320, height: 500 });
  await page.getByTitle('Добавить запись').click();
  const menu = page.locator('.fit-menu-layer');
  const card = page.locator('.fit-entry-card');
  const checkScroll = async (selector: string) => {
    const area = page.locator(selector);
    const rect = (await area.boundingBox())!;
    const top = () => area.evaluate((el) => el.scrollTop);
    await swipe(rect.x + 58, rect.y + rect.height - 35, -130);
    await expect.poll(top).toBeGreaterThan(15);
    await area.evaluate((el) => (el.scrollTop = 42));
    await swipe(rect.x + 58, rect.y + 56, 149);
    await expect.poll(top).toBeLessThan(1);
    await expect(area).toBeVisible();
    await expect(page.locator('[data-pull-ready]')).toHaveCount(0);
  };
  await menu
    .locator('.fit-sheet')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  await checkScroll('.fit-sheet-scroll');
  await page.locator('[data-entry-key=manual]').click();
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  await checkScroll('.fit-entry-content');
  const title = card.getByLabel('Название блюда');
  await title.fill('Проверка');
  const field = (await title.boundingBox())!;
  await swipe(field.x + 30, field.y + 16, 128);
  await expect(title).toHaveValue('Проверка');
  await title.blur();
  await expect(title).not.toBeFocused();
  await swipe(field.x + 30, field.y + 16, 125);
  await expect(card).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  const settled = async () => {
    await expect
      .poll(() => card.evaluate((el) => el.getAnimations().every((a) => a.playState === 'finished')))
      .toBe(true);
  };
  await page.locator('[data-entry-key=weight]').click();
  await settled();
  const weight = card.getByLabel('Вес за выбранный день (кг)');
  const original = await weight.inputValue();
  const ruler = (await card.locator('.weight-ruler').boundingBox())!;
  await swipe(ruler.x + 180, ruler.y + 12, 45, -20);
  await settled();
  await expect(weight).toHaveValue(original);
  await swipe(ruler.x + 180, ruler.y + 12, 3, -90);
  await expect(weight).toHaveValue((Number(original) + 1).toFixed(1));
  await swipe(ruler.x + 180, ruler.y + 12, 120, 10, true);
  await settled();
  await expect(weight).toHaveValue((Number(original) + 1).toFixed(1));
  await swipe(ruler.x + 180, ruler.y + 12, 120, 10);
  await expect(card).toHaveCount(0);

  await page.locator('[data-entry-key=recipe]').click();
  await settled();
  const recipes = (await card.locator('.glass-switch').boundingBox())!;
  await swipe(recipes.x + recipes.width * 0.75, recipes.y + 22, 43, -15);
  await settled();
  await expect(card.getByLabel('Калории на порцию')).toBeVisible();
  await swipe(recipes.x + recipes.width * 0.25, recipes.y + 22, 2, recipes.width * 0.5);
  await expect(card.getByLabel('Калории на порцию')).toHaveCount(0);
  await swipe(recipes.x + 40, (await card.locator('.glass-switch').boundingBox())!.y + 22, 119);
  await expect(card).toHaveCount(0);

  await page.locator('[data-entry-key=water]').click();
  await card.getByLabel('Добавить 500 мл').click();
  const save = (await card.locator('.editor-action').boundingBox())!;
  await swipe(save.x + 35, save.y + 8, 112);
  await expect(card).toHaveCount(0);
  const tile = (await page.locator('[data-entry-key=camera]').boundingBox())!;
  await swipe(tile.x + 30, tile.y + 30, 130);
  await expect(menu).toHaveCount(0);
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('A quick back or downward drag returns just the editor to the menu', async ({ page }) => {
  const { errors } = await openDiary(page);
  await page.getByTitle('Добавить запись').click();
  const tile = page.locator('[data-entry-key="voice"]');
  const card = page.locator('.fit-entry-card');
  await tile.click();
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tile).toBeFocused();
  await tile.click();
  const grip = card.locator('.fit-grab');
  await grip.hover();
  const rect = (await grip.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 130, { steps: 7 });
  await page.mouse.up();
  await expect(tile).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tile.click();
  await expect(card).toBeVisible();
  expect(await card.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.getByLabel('К способам записи').click();
  await expect(tile).toBeFocused();
  await closeAddMenu(page);
  expect(errors).toEqual([]);
});

test('Add card, manual nutrition, navigation and reduced motion', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const add = page.getByTitle('Добавить запись');
  const card = page.getByRole('dialog', { name: 'Добавить в дневник' });
  await add.click();
  await expect(card).toBeVisible();
  await expect(page.getByTitle('Добавить 250 мл')).toBeAttached();
  if (process.env.FITAI_SCREENSHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/sheet.png' });
  }
  await page.getByText('Вручную', { exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(add).toBeFocused();
  await page.setViewportSize({ width: 320, height: 560 });
  await add.click();
  await card.getByText('Шаги', { exact: true }).click();
  await page.getByRole('button', { name: 'Добавить 500 шагов' }).click();
  await page.getByRole('button', { name: 'Добавить 1000 шагов' }).click();
  await expect(page.getByLabel('Шагов за день')).toHaveValue('1500');
  await page.getByRole('button', { name: 'Убрать 500 шагов' }).click();
  await expect(page.getByLabel('Шагов за день')).toHaveValue('1000');
  await page.getByLabel('Шагов за день').fill('1400');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect.poll(() => Object.values(getRow()?.payload.steps || {})).toEqual([1400]);
  await closeAddMenu(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await add.click();
  await page.getByText('Вручную', { exact: true }).click();
  await page.getByLabel('Название блюда').fill('Домашняя овсянка с ягодами');
  await page.getByLabel('ккал', { exact: true }).fill('320');
  await page.getByLabel('Белки, г', { exact: true }).fill('12');
  await page.getByText('Сохранить в дневник', { exact: true }).click();
  await expect.poll(() => getRow()?.payload.meals?.length).toBe(1);
  await closeAddMenu(page);
  await expect
    .poll(() =>
      page
        .locator('.fit-product img')
        .first()
        .evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(getRow().payload.meals[0]).toMatchObject({
    title: 'Домашняя овсянка с ягодами',
    calories: 320,
    proteins_g: 12,
  });
  await page.getByTitle('Тёмная тема').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByTitle('Добавить 250 мл').click();
  await expect(page.getByText('250 мл', { exact: true })).toBeVisible();
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/home.png' });
  await page.getByTitle('Предыдущий день').click();
  await expect(page.getByText('Домашняя овсянка с ягодами')).toHaveCount(0);
  await page.getByTitle('Следующий день').click();
  await expect(page.getByText('Домашняя овсянка с ягодами')).toBeVisible();
  await page.getByTitle('Графики прогресса').click();
  const week = page.locator('.fit-week');
  await week.getByText('Вода', { exact: true }).click();
  await expect(week.getByRole('strong')).toContainText('250 мл');
  await week.getByText('Калории', { exact: true }).click();
  await expect(week.getByRole('strong')).toContainText('320 ккал');
  await week.getByText(/Открыть дневник за/).click();
  await page.getByText('Текст и голос', { exact: true }).click();
  await expect(page.getByLabel('Что записать в дневник')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await page.getByText('Фото еды', { exact: true }).click();
  await expect(page.getByLabel('Закрыть сканер')).toBeVisible();
  await page.getByLabel('Закрыть сканер').click();
  expect(errors).toEqual([]);
});

test('Rejected writes can be retried and another account on this device starts empty', async ({ page }) => {
  const { getRow, user, write, errors } = await openDiary(page);
  await page.route('**/rest/v1/fitai_diaries*', (r) =>
    r.request().method() === 'GET'
      ? r.fallback()
      : r.fulfill({ status: 403, json: { code: '42501', message: 'Rejected' } }),
  );
  const add = page.getByTitle('Добавить 250 мл');
  await add.click();
  const retry = page.getByTitle('Нажмите для синхронизации');
  await expect(retry).toBeVisible();
  expect(getRow()).toBeNull();
  await page.unroute('**/rest/v1/fitai_diaries*');
  await retry.click();
  await expect.poll(() => Object.values(getRow()?.payload.water ?? {})).toEqual([250]);
  await expect(retry).toHaveCount(0);
  await add.click();
  await expect.poll(() => Object.values(getRow()?.payload.water ?? {})).toEqual([500]);
  await page.getByTitle('Выйти из аккаунта').click();
  await expect(page.getByPlaceholder('Почта аккаунта CalZen')).toBeVisible();
  const first = getRow();
  write(null);
  user.id = '00000000-0000-4000-8000-000000000002';
  user.email = 'second@example.invalid';
  user.user_metadata.display_name = 'Second';
  await page.getByPlaceholder('Почта аккаунта CalZen').fill(user.email);
  await page.locator('[type=password]').fill('example');
  await page.getByRole('button', { name: 'Войти в аккаунт' }).click();
  await add.click();
  await expect.poll(() => getRow()?.user_id).toBe(user.id);
  expect(first.user_id).not.toBe(user.id);
  expect(Object.values(first.payload.water)).toEqual([500]);
  expect(Object.values(getRow().payload.water)).toEqual([250]);
  expect(getRow().payload.profile.name).toBe('Second');
  expect(errors).toEqual([]);
});

test('A full local cache cannot silently drop water from the cloud copy', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && /_(water|steps)_/.test(key))
        throw new DOMException('Full', 'QuotaExceededError');
      save.call(this, key, value);
    };
  });
  await page.context().setOffline(true);
  await page.getByTitle('Добавить 250 мл').click();
  await expect(page.getByText('250 мл', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: /Не закрывайте/ })).toBeVisible();
  await page.getByText('Шаги', { exact: true }).first().click();
  await page.getByPlaceholder('0', { exact: true }).fill('4200');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  expect(getRow()).toBeNull();
  await page.context().setOffline(false);
  await expect.poll(() => Object.values(getRow()?.payload.water ?? {})).toEqual([250]);
  await expect(page.getByText(/Не закрывайте/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('250 мл', { exact: true })).toBeVisible();
  await page.getByTitle('Добавить 250 мл').click();
  await expect.poll(() => Object.values(getRow()?.payload.water ?? {})).toEqual([500]);
  expect(Object.values(getRow().payload.steps)).toEqual([4200]);
  expect(errors).toEqual([]);
});

test('Viewing another week does not trigger a water reminder for a completed slot', async ({ page }) => {
  await page.clock.install({ time: await page.evaluate(() => new Date().setHours(13, 59, 0, 0)) });
  const sent: string[] = [];
  await page.route('**/api/telegram/notify', (r) => {
    sent.push(r.request().postDataJSON().text);
    return r.fulfill({ json: { ok: true, tag: 'test-pair' } });
  });
  const { getRow } = await openDiary(page);
  for (let i = 0; i < 3; i++) await page.getByTitle('Добавить 250 мл').click();
  await expect.poll(() => Object.values(getRow()?.payload.water ?? {})).toEqual([750]);
  await page.getByTitle('Выбрать дату').click();
  await page.getByTitle('Предыдущая неделя').click();
  await expect(page.getByText('0 мл', { exact: true })).toBeVisible();
  await page.getByTitle('Профиль и настройки').click();
  await page.getByRole('button', { name: 'Включить и проверить' }).click();
  await expect(page.getByText('Тестовое сообщение отправлено.')).toBeVisible();
  await page.clock.fastForward(5 * 60_000);
  await expect.poll(() => sent.length).toBeGreaterThanOrEqual(2);
  await page.clock.fastForward(5 * 60_000);
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('notif_sent_food'))))
    .toBe(true);
  expect(sent).toHaveLength(2);
});

test('Backdated weight does not replace the current measurement and charts load on demand', async ({
  page,
}) => {
  const { getRow, errors } = await openDiary(page);
  const openWeight = async () => {
    await page.getByTitle('Добавить запись').click();
    await page.getByText('Записать вес', { exact: true }).first().click();
  };
  const input = page.getByLabel('Вес за выбранный день (кг)');
  const save = async (value: string) => {
    await openWeight();
    await input.fill(value);
    await page.getByText('Сохранить замер', { exact: true }).click();
    await expect.poll(() => getRow()?.payload.weights[0]?.weight_kg).toBe(Number(value));
    await closeAddMenu(page);
  };
  await save('73.5');
  await save('73.2');
  await page.getByTitle('Выбрать дату').click();
  await page.getByTitle('Предыдущая неделя').click();
  await save('75');
  expect(getRow().payload.profile.weight_kg).toBe(73.2);
  await page.getByRole('button', { name: 'Сегодня', exact: true }).click();
  await openWeight();
  await expect(input).toHaveValue('73.2');
  await page.locator('.mass-tabs').getByText('История').click();
  await page.getByTitle('Удалить замер', { exact: true }).first().click();
  await page.locator('.mass-delete').getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect.poll(() => getRow().payload.profile.weight_kg).toBe(73.5);
  await expect(input).toHaveValue('73.5');
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/measurements.png' });
  await page.getByLabel('Закрыть замеры').click();
  await closeAddMenu(page);
  await page.getByTitle('Графики прогресса').click();
  await expect(page.getByText('Статистика (30 дней)')).toBeVisible();
  await expect(page.locator('.mass-summary')).toContainText('73,5 кг');
  await expect(page.getByText(/За 30 дней нет записей о питании/)).toBeVisible();
  await expect(page.locator('.mass-canvas svg')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/progress.png', animations: 'disabled' });
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByText('Статистика (30 дней)')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Time slots send one reminder per category and respect disabling', async ({ page }) => {
  await page.clock.install({ time: await page.evaluate(() => new Date().setHours(13, 59, 0, 0)) });
  const sent: string[] = [];
  await page.route('**/api/telegram/notify', (r) => {
    sent.push(r.request().postDataJSON().text);
    return r.fulfill({ json: { ok: true, tag: 'test-pair' } });
  });
  await openDiary(page);
  await page.getByTitle('Профиль и настройки').click();
  await page.getByRole('button', { name: 'Включить и проверить' }).click();
  await expect(page.getByText('Тестовое сообщение отправлено.')).toBeVisible();
  await page.clock.fastForward(5 * 60_000);
  await expect.poll(() => sent.length).toBe(3);
  await page.clock.fastForward(5 * 60_000);
  await page.clock.fastForward(5 * 60_000);
  await page.getByRole('button', { name: 'Отключить', exact: true }).click();
  await page.clock.setSystemTime(await page.evaluate(() => new Date().setHours(19, 0, 0, 0)));
  await page.clock.fastForward(5 * 60_000);
  expect(sent).toHaveLength(3);
});

test('Recipe portions, fridge input and coach reply use the selected tool', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  const recipe = {
    title: 'Яблочная каша',
    meal_type: 'lunch',
    calories: 350,
    macros: { proteins_g: 10, fats_g: 8, carbs_g: 50, fiber_g: 3 },
    prep_time_mins: 10,
    ingredients: ['Хлопья 60 г', 'Молоко 150 мл'],
    instructions: ['Сварите кашу'],
    why_it_fits_goal: 'Пример',
  };
  await page.route('**/api/gemini/generate-recipe', (r) => {
    expect(r.request().postDataJSON().targetCalories).toBe(350);
    return r.fulfill({ json: recipe });
  });
  await page.route('**/api/gemini/fridge-recipe', (r) => {
    expect(r.request().postDataJSON().ingredientsText).toBe('Яблоко');
    return r.fulfill({
      json: { detected_ingredients: ['Яблоко'], suggested_recipes: [recipe], ai_fridge_comment: 'Пример' },
    });
  });
  await page.route('**/api/gemini/chat', (r) => {
    expect(r.request().postDataJSON().messages).toEqual([{ role: 'user', content: 'Завтрак' }]);
    return r.fulfill({ json: { reply: 'Ответ тренера для теста' } });
  });
  await page.getByTitle('Добавить запись').click();
  await page.getByText('Сгенерировать рецепт', { exact: true }).first().click();
  const calories = page.getByLabel('Калории на порцию');
  await calories.fill('');
  const generate = page.getByText('Сгенерировать рецепт', { exact: true }).last();
  await expect(generate.locator('..')).toBeDisabled();
  await calories.fill('350');
  await generate.click();
  await expect(page.getByText('Хлопья 60 г', { exact: true })).toBeVisible();
  await expect(page.getByText('Молоко 150 мл', { exact: true })).toBeVisible();
  await expect(page.getByText('Польза 9/10')).toHaveCount(0);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/recipe.png' });
  await calories.fill('400');
  await expect(page.getByText('Яблочная каша')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByRole('dialog', { name: 'Добавить в дневник' })).toBeVisible();
  await page.getByText('Что в холодильнике?', { exact: true }).first().click();
  const fridge = page.getByText('Подобрать рецепты');
  await expect(fridge.locator('..')).toBeDisabled();
  await page.getByLabel('Список продуктов').fill('Яблоко');
  await fridge.click();
  await expect(page.getByText('Яблочная каша', { exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await closeAddMenu(page);
  await page.getByTitle('ИИ-Тренер').click();
  const chat = page.getByLabel('Вопрос тренеру');
  await chat.fill('Завтрак');
  await chat.press('Enter');
  await expect(page.getByText('Ответ тренера для теста', { exact: true })).toBeVisible();
  await page.route('**/api/gemini/weather-advice', (r) => {
    const body = r.request().postDataJSON();
    expect(body).toEqual({ temp: 7, condition: 'Дождь', userGoal: expect.any(String) });
    return r.fulfill({
      json: {
        recommended_location: 'Дома',
        recommended_workout: 'Растяжка',
        ai_advice: 'Совет по погоде',
        clothing_tip: 'Футболка',
      },
    });
  });
  await page.getByText('Тренировка по погоде').click();
  await page.getByLabel('Температура, °C').fill('7');
  await page.getByLabel('Погода', { exact: true }).fill('Дождь');
  await page.getByRole('button', { name: 'Получить совет' }).click();
  await expect(page.getByText(/Совет по погоде/)).toBeVisible();
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('JSON import selects only one completed workout and a repeat stays empty', async ({ page }) => {
  const { getRow, user } = await openDiary(page);
  const rows = [{ id: 'one', date: '2026-01-01', completed: true, user_id: 'fixture', display_title: 'Бег' }];
  await page.route('**/api/antigravity/preview', async (r) => {
    expect(r.request().postDataJSON()).toEqual({ id: user.id, logs: rows });
    return r.fulfill({
      json: [
        {
          id: 'ag:fixture:one',
          date: '2026-01-01',
          title: 'Бег',
          type: 'cardio',
          calories_burned: 0,
          calories_unknown: true,
          duration_minutes: 30,
        },
      ],
    });
  });
  await page.getByTitle('График тренировок').first().click();
  await page.getByText('Импорт из Antigravity.me').click();
  const load = (text: string) =>
    page
      .getByLabel('Открыть JSON')
      .setInputFiles({ name: 'demo.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await load('{');
  await expect(page.getByText('Проверьте формат JSON.')).toBeVisible();
  await load(JSON.stringify(rows));
  await page.getByLabel('Начиная с').fill('2026-01-01');
  await page.getByRole('checkbox', { name: /Бег/ }).check();
  await page.getByText(/Добавить в дневник \(1\)/).click();
  await expect.poll(() => getRow()?.payload.workouts.length).toBe(1);
  await load(JSON.stringify(rows));
  await expect(page.getByText('Новых завершённых тренировок нет.')).toBeVisible();
  expect(getRow().payload.workouts.map((w: any) => w.id)).toEqual(['ag:fixture:one']);
});

test('Weekly plan changes only the requested day and keeps it intact on provider failure', async ({
  page,
}) => {
  const { getRow, errors } = await openDiary(page);
  const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const schedule = days.map((day) => ({
    day,
    workout_name: 'Сила ' + day,
    type: 'strength',
    venue: 'gym',
    estimated_calories_burn: 200,
    exercises: [{ name: 'Приседания', sets: 3, reps: '10' }],
  }));
  const nutrition = {
    target_calories: 2100,
    macros: { proteins_g: 100, fats_g: 70, carbs_g: 250, fiber_g: 25 },
    daily_steps: 7000,
    water_ml: 2000,
  };
  await page.route('**/api/gemini/generate-workout', (r) =>
    r.fulfill({ json: { nutrition, workout_plan: { weekly_frequency: 4, focus: 'Сила', schedule } } }),
  );
  let selected = '';
  await page.route('**/api/gemini/adapt-workout-venue', (r) => {
    const data = r.request().postDataJSON();
    if (data.targetVenue !== 'home') return r.fulfill({ status: 503, json: { error: 'Unavailable' } });
    selected = data.day;
    return r.fulfill({
      json: {
        ...data.currentWorkout,
        venue: 'home',
        workout_name: 'Дома без инвентаря',
        exercises: [{ name: 'Планка', sets: 2, reps: '30 сек' }],
      },
    });
  });
  await page.getByTitle('График тренировок').first().click();
  const ai = 'Сгенерировать индивидуальный ИИ-план';
  await page.getByTitle(ai).click();
  await page.getByRole('button', { name: 'Создать ИИ-план', exact: true }).click();
  const plan = () => getRow()?.payload.profile.workout_plan?.schedule;
  await expect.poll(plan).toEqual(schedule);
  const globalVenue = getRow().payload.profile.workout_venue;
  await page.getByRole('button', { name: /Дома/ }).first().click();
  await expect.poll(() => plan().find((d: any) => d.day === selected)?.venue).toBe('home');
  expect(plan().filter((d: any) => d.day !== selected)).toEqual(schedule.filter((d) => d.day !== selected));
  expect(getRow().payload.profile.workout_venue).toBe(globalVenue);
  const before = structuredClone(plan());
  await page
    .getByRole('button', { name: /На улице/ })
    .first()
    .click();
  await expect(page.getByText(/Место не изменено/)).toBeVisible();
  expect(plan()).toEqual(before);
  expect(errors).toEqual([]);
});

test('Favorite photos stay local until requested and analysis can be retried', async ({ page }) => {
  const { getRow } = await openDiary(page);
  let calls = 0;
  await page.route('**/api/gemini/analyze-food', (r) => {
    calls++;
    return calls === 1 ? r.fulfill({ status: 503, body: 'Unavailable' }) : r.fallback();
  });
  await page.getByTitle('Добавить запись').click();
  await page.getByText('Избранное', { exact: true }).first().click();
  await page.getByText('Создать шаблон блюда', { exact: true }).click();
  await page.getByLabel('Загрузить или сделать фото').setInputFiles('public/android-chrome-192x192.png');
  const analyze = page.getByText('Отправить фото в Gemini и заполнить поля');
  await expect(analyze).toBeVisible();
  expect(calls).toBe(0);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/consent.png' });
  await analyze.click();
  await expect(page.getByText(/Распознавание временно недоступно/)).toBeVisible();
  await analyze.click();
  const title = page.getByPlaceholder(/Творожная запеканка/);
  await expect(title).toHaveValue('Тестовый завтрак');
  expect(getRow()).toBeNull();
  const icons = page.getByRole('group', { name: 'Иконка блюда' });
  const illustrations = icons.locator('button img');
  await expect(illustrations).toHaveCount(30);
  await expect
    .poll(() =>
      illustrations.evaluateAll((images) =>
        images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true);
  const apple = icons.getByRole('button', { name: 'Яблоко' });
  await apple.click();
  await expect(apple).toHaveAttribute('aria-pressed', 'true');
  await title.fill('Исправленное блюдо');
  await page.getByText('Сохранить шаблон').click();
  await expect.poll(() => getRow()?.payload.favorites[0].title).toBe('Исправленное блюдо');
  expect(getRow().payload.favorites[0].icon).toBe('apple');
  expect(getRow().payload.meals).toEqual([]);
  expect(JSON.stringify(getRow())).not.toContain('data:image/');
  expect(calls).toBe(2);
});

test('Responsive Telegram workout, profile and add sheet respect the visible area', async ({
  page,
  browserName,
}) => {
  const { errors } = await openDiary(page);
  const capture = async (name: string) => {
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/' + name + '.png' });
  };
  await page.getByTitle('Тёмная тема').click();
  await expect(page.locator('html')).toHaveAttribute('data-header', '#0e1917');
  await expect(page.locator('html')).toHaveAttribute('data-bar', '#192825');
  await page.getByTitle('График тренировок').click();
  await page
    .getByRole('group', { name: 'Дни тренировок' })
    .getByRole('button', { name: /Тренировка/ })
    .first()
    .click();
  const card = page.locator('.fit-workout');
  const exercise = card.locator('.fit-exercise').first();
  await page.getByTitle('Редактировать график на этот день').click();
  await expect(page.getByText('Сохранить изменения')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByText('Сохранить изменения')).toHaveCount(0);
  await expect(card).toBeVisible();
  await exercise.click();
  await expect(exercise).toHaveAttribute('aria-pressed', 'true');
  await exercise.press('Space');
  await expect(exercise).toHaveAttribute('aria-pressed', 'false');
  for (const width of [320, 375, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await card.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBeTruthy();
    if (width === 375) {
      await card.evaluate((e) => e.scrollIntoView());
      await capture('exercise');
    }
  }
  await page.getByTitle('Профиль и настройки').click();
  const profile = page.getByRole('dialog', { name: 'Профиль и цели' });
  await profile.getByRole('button', { name: '14:10' }).click();
  await expect(profile.getByRole('slider', { name: 'Часы голодания' })).toHaveValue('14');
  for (const width of [320, 375, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    await profile.locator('.fit-projection').evaluate((e) => e.scrollIntoView());
    expect(await profile.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBeTruthy();
    expect(
      await profile
        .locator('.fit-nutrients input')
        .evaluateAll((fields) => fields.every((e) => e.clientWidth >= 80)),
    ).toBeTruthy();
    if (width === 375 || width === 320) await capture('goals-' + width);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => {
    const style = document.documentElement.style;
    style.setProperty('--tg-content-safe-area-inset-top', '24px');
    style.setProperty('--tg-safe-area-inset-bottom', '16px');
    style.setProperty('--tg-viewport-height', '480px');
  });
  await expect.poll(() => profile.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(464);
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(profile).toHaveCount(0);
  const add = page.getByTitle('Добавить запись');
  expect(await add.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(464);
  await add.click();
  const sheet = page.locator('.fit-sheet');
  await expect(sheet).toBeVisible();
  await expect.poll(() => sheet.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(464);
  expect(await sheet.evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(24);
  expect(errors).toEqual([]);
});
test('Fasting options open above navigation, back closes them and missing bot configuration is explicit', async ({
  page,
  browserName,
}) => {
  await openDiary(page);
  await page.route('**/api/health', (r) => r.fulfill({ json: { telegramNotifications: false } }));
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    const banner = page.locator('#fasting-banner-card');
    await expect(banner).toBeVisible();
    expect(await banner.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBeTruthy();
    if (width === 1280 && process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/wide.png' });
  }
  await page.setViewportSize({ width: 320, height: 480 });
  await page.getByTitle('Настроить часы и схему голодания').click();
  const menu = page.getByRole('dialog', { name: 'Схема голодания' });
  await expect(menu).toBeVisible();
  expect(await menu.evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)).toBeTruthy();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(menu).toHaveCount(0);
  await page.getByTitle('Профиль и настройки').click();
  await expect(page.getByText('Отправка напоминаний через бота пока не подключена.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Включить и проверить' })).toHaveCount(0);
});

test('Floating menu follows the selected tab and keeps the raised action clear of Telegram controls', async ({
  page,
  browserName,
}) => {
  const { errors } = await openDiary(page);
  const nav = page.getByRole('navigation', { name: 'Разделы FitAI' });
  const add = nav.getByRole('button', { name: 'Добавить запись' });
  const pill = nav.locator('.fit-nav-highlight');
  const aligned = async () =>
    expect
      .poll(() =>
        pill.evaluate((e) => {
          const rect = e.getBoundingClientRect();
          const target = e.closest('nav')!.querySelector('[aria-current]')!.getBoundingClientRect();
          return Math.abs(rect.left - target.left) + Math.abs(rect.width - target.width);
        }),
      )
      .toBeLessThan(1);
  const screenshot = async (name: string) => {
    if (browserName === 'chromium' && process.env.FITAI_SCREENSHOTS) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/' + name + '.png' });
    }
  };
  await expect(nav.getByRole('button')).toHaveCount(5);
  for (const width of [320, 375, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    await aligned();
    const bar = await nav.boundingBox(),
      disc = await add.boundingBox();
    expect(bar!.x).toBeGreaterThan(8);
    expect(bar!.width).toBeLessThanOrEqual(355);
    expect(disc!.width).toEqual(disc!.height);
    expect(disc!.y).toBeLessThan(bar!.y);
    expect(Math.abs(disc!.x + disc!.width / 2 - width / 2)).toBeLessThan(1);
    if (width === 375) await screenshot('nav-light');
  }
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByTitle('Тёмная тема').click();
  await nav.getByTitle('График тренировок').click();
  await aligned();
  await screenshot('nav-sport');
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(nav.getByRole('button', { name: 'Дневник' })).toHaveAttribute('aria-current', 'page');
  await aligned();
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot('nav-dark');
  await add.click();
  await expect(page.getByRole('dialog', { name: 'Добавить в дневник' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(add).toBeFocused();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const title of ['Графики прогресса', 'ИИ-Тренер']) {
    const action = nav.getByTitle(title);
    await action.click();
    await expect(action).toHaveAttribute('aria-current', 'page');
    await aligned();
    await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
    await expect(nav.getByRole('button', { name: 'Дневник' })).toHaveAttribute('aria-current', 'page');
    await aligned();
  }
  expect(errors).toEqual([]);
});

test('Progress and coach are pages with persistent navigation, selections, chat and drafts', async ({
  page,
  browserName,
}) => {
  const { errors } = await openDiary(page);
  const capture = async (name: string) => {
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium') {
      await page.waitForTimeout(330);
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/' + name + '.png' });
    }
  };
  const nav = page.getByRole('navigation', { name: 'Разделы FitAI' });
  const visit = async (title: string) => {
    const button = nav.getByTitle(title);
    await button.click();
    await expect(button).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('main > .fit-page')).toHaveCount(1);
    await expect(page.locator('.fixed.inset-0')).toHaveCount(0);
    await expect(nav).toBeInViewport({ ratio: 1 });
  };
  await page.getByTitle('Добавить 250 мл').click();
  await visit('Графики прогресса');
  const week = page.locator('.fit-week');
  await week.getByText('Вода', { exact: true }).click();
  await expect(week.getByRole('strong')).toContainText('250 мл');
  const first = week.locator('.fit-bars button').first();
  await first.click();
  await capture('tabs-progress');
  await visit('ИИ-Тренер');
  const input = page.getByLabel('Вопрос тренеру');
  await page.getByText('Что приготовить на завтрак?', { exact: true }).click();
  await expect(input).toHaveValue('Что приготовить на завтрак?');
  await input.fill('Черновик вопроса');
  await capture('tabs-coach');
  await page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty('--tg-viewport-height', '450px');
    s.setProperty('--tg-content-safe-area-inset-top', '24px');
    s.setProperty('--tg-safe-area-inset-bottom', '16px');
  });
  expect(await input.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThan(
    await nav.locator('.fit-add').evaluate((e) => e.getBoundingClientRect().top),
  );
  await page.evaluate(() => {
    const s = document.documentElement.style;
    for (const k of [
      '--tg-viewport-height',
      '--tg-content-safe-area-inset-top',
      '--tg-safe-area-inset-bottom',
    ])
      s.removeProperty(k);
  });

  for (const width of [320, 375, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 710 });
    expect(await input.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThan(
      await nav.locator('.fit-add').evaluate((e) => e.getBoundingClientRect().top),
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await nav.getByTitle('Добавить запись').click();
  await expect(page.getByRole('dialog', { name: 'Добавить в дневник' })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(input).toHaveValue('Черновик вопроса');
  await visit('Графики прогресса');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(week.getByText('Вода', { exact: true })).toHaveAttribute('aria-pressed', 'true');
  await visit('График тренировок');
  await visit('ИИ-Тренер');
  await expect(input).toHaveValue('Черновик вопроса');
  let response!: Route;
  await page.route('**/api/gemini/chat', (r) => {
    response = r;
  });
  await input.press('Enter');
  await expect.poll(() => !!response).toBeTruthy();
  await visit('Дневник');
  await response.fulfill({ json: { reply: 'Ответ после переключения' } });
  await page.getByTitle('Тёмная тема').click();
  await visit('ИИ-Тренер');
  await expect(page.getByText('Ответ после переключения', { exact: true })).toBeVisible();
  await capture('tabs-chat');
  await page.getByTitle('Заметки').click();
  await page.getByText('Новая', { exact: true }).click();
  await page.getByPlaceholder('Заголовок заметки').fill('Моя заметка');
  await visit('Графики прогресса');
  await visit('ИИ-Тренер');
  await expect(page.getByPlaceholder('Заголовок заметки')).toHaveValue('Моя заметка');
  await visit('Дневник');
  expect(errors).toEqual([]);
});

const indicatorPosition = (page: Page) =>
  page.locator('.fit-nav-highlight').evaluate((el) => {
    const first = el.closest('nav')!.querySelector('.fit-nav-item')!.getBoundingClientRect();
    return (el.getBoundingClientRect().left - first.left) / first.width;
  });

test('Dock lens follows the pointer across add, commits only on release and cancels safely', async ({
  page,
}) => {
  const { errors } = await openDiary(page);
  const nav = page.locator('.fit-nav');
  const main = page.locator('main.fit-main');
  const first = (await nav.locator('.fit-nav-item').first().boundingBox())!;
  const x = (n: number) => first.x + (n + 0.5) * first.width;
  const y = first.y + first.height / 2;
  const move = async (n: number) => page.mouse.move(x(n), y, { steps: 5 });
  await move(0);
  await page.mouse.down();
  const lens = nav.locator('.fit-lens-window');
  await expect(nav).toHaveAttribute('data-lifted', 'true');
  await expect.poll(async () => (await lens.boundingBox())!.height).toBeGreaterThan(70);
  await expect(nav.getByRole('button')).toHaveCount(5);
  await page.mouse.move(x(0), y - 10);
  await expect(nav).toHaveAttribute('data-lifted', 'true');
  await move(1.25);
  await expect.poll(() => indicatorPosition(page)).toBeCloseTo(1.25, 1);
  await expect(nav.locator('[data-hovered]')).toHaveAttribute('data-tab', 'schedule');
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/glass-light.png' });
  await move(2);
  await expect.poll(() => indicatorPosition(page)).toBeCloseTo(2, 1);
  await move(3);
  await expect(nav.locator('[data-hovered]')).toHaveAttribute('data-tab', 'stats');
  await expect
    .poll(async () => {
      const glass = (await lens.boundingBox())!;
      const icon = (await lens.locator('.fit-lens-item svg').nth(2).boundingBox())!;
      return Math.abs(glass.x + glass.width / 2 - icon.x - icon.width / 2);
    })
    .toBeLessThan(2);
  await expect(main).toHaveAttribute('data-tab', 'diary');
  await page.mouse.up();
  await expect(main).toHaveAttribute('data-tab', 'stats');
  await expect(lens).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTitle('Тёмная тема').click();
  await move(3);
  await page.mouse.down();
  await move(1);
  await expect.poll(() => indicatorPosition(page)).toBeCloseTo(1, 1);
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/glass-dark.png' });
  await page.mouse.move(x(1), y - 120);
  await page.mouse.up();
  await expect.poll(() => indicatorPosition(page)).toBeCloseTo(3, 1);
  await expect(main).toHaveAttribute('data-tab', 'stats');
  await nav.getByTitle('Добавить запись').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('Mobile dock', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  test('One-finger taps and cancelled drags preserve actions on a phone viewport', async ({ page }) => {
    const { errors } = await openDiary(page);
    const nav = page.locator('.fit-nav');
    await nav.getByTitle('ИИ-Тренер').tap();
    await expect(page.locator('.fit-compose')).toBeVisible();
    await expect.poll(() => indicatorPosition(page)).toBeCloseTo(4, 1);
    const button = (await nav.getByTitle('ИИ-Тренер').boundingBox())!;
    const y = button.y + 20;
    await page.mouse.move(button.x + 20, y);
    await page.mouse.down();
    await page.mouse.move(70, y, { steps: 6 });
    await expect(nav).toHaveAttribute('data-dragging', 'true');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    await expect.poll(() => indicatorPosition(page)).toBeCloseTo(4, 1);
    await nav.getByTitle('Добавить запись').tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('Horizontal swipes track the finger, skip add, cancel cleanly and respect vertical scroll and editors', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const { errors } = await openDiary(page);
  const nav = page.locator('.fit-nav');
  const main = page.locator('main.fit-main');
  const touch = async (name: string, x: number, y: number, selector = 'main.fit-main') => {
    await page
      .locator(selector)
      .first()
      .evaluate(
        (el, { name, x, y }) => {
          const point = { clientX: x, clientY: y, identifier: 1 };
          const event = new Event(name, { bubbles: true, cancelable: true });
          Object.assign(event, {
            touches: name === 'touchend' || name === 'touchcancel' ? [] : [point],
            changedTouches: [point],
          });
          el.dispatchEvent(event);
        },
        { name, x, y },
      );
  };
  const drag = async (from: number, to: number, selector?: string) => {
    await touch('touchstart', from, 340, selector);
    await touch('touchmove', to, 340, selector);
    await touch('touchend', to, 340, selector);
  };
  await expect(page.locator('#fit-launch')).toBeHidden();
  await expect(page.locator('.fit-brand')).toContainText('В облаке');
  await touch('touchstart', 300, 300);
  await touch('touchmove', 180, 300);
  await expect(main).toHaveAttribute('data-swiping', 'true');
  await expect.poll(() => indicatorPosition(page)).toBeCloseTo(120 / 375, 1);
  const neighbour = main.locator('.fit-page[inert]');
  await expect(neighbour).toBeInViewport();
  if (process.env.FITAI_SCREENSHOTS)
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/glass-swipe.png' });
  await touch('touchcancel', 180, 300);
  await expect(neighbour).toHaveCount(0);
  await expect(main).toHaveAttribute('data-tab', 'diary');
  await touch('touchstart', 300, 240);
  await touch('touchmove', 180, 480);
  await touch('touchend', 180, 480);
  await expect(main).toHaveAttribute('data-tab', 'diary');
  await drag(70, 260);
  await expect(main).toHaveAttribute('data-tab', 'diary');
  for (const tab of ['schedule', 'stats', 'coach']) {
    await drag(300, 85);
    await expect(main).toHaveAttribute('data-tab', tab);
    await expect(nav).toBeInViewport();
  }
  await drag(55, 290, '.fit-compose input');
  await expect(main).toHaveAttribute('data-tab', 'coach');
  await drag(45, 305);
  await expect(main).toHaveAttribute('data-tab', 'stats');
  await nav.getByTitle('Добавить запись').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await drag(45, 305);
  await expect(main).toHaveAttribute('data-tab', 'stats');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await touch('touchstart', 45, 340);
  await touch('touchmove', 305, 340);
  await expect(neighbour).toHaveCount(0);
  await touch('touchend', 305, 340);
  await expect(main).toHaveAttribute('data-tab', 'schedule');
  await drag(45, 305);
  await expect(main).toHaveAttribute('data-tab', 'diary');
  expect(errors).toEqual([]);
});

test('Mini App message buttons only navigate and never save without confirmation', async ({ page }) => {
  const { getRow, errors } = await openDiary(page);
  for (const [target, selector] of [
    ['stats', '.fit-week'],
    ['coach', '.fit-compose'],
    ['add', '.fit-choices'],
    ['steps', '.step-editor'],
    ['schedule', '.fit-schedule-days'],
    ['water', '.fixed.inset-0'],
  ]) {
    await page.goto('/?fitai=' + target + '#tgWebAppVersion=8.0');
    await expect(page.locator(selector).first()).toBeVisible();
    expect(getRow()).toBeNull();
  }
  expect(errors).toEqual([]);
});
test('Phone touch events drag the indicator continuously and allow native vertical scrolling', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Native touch injection uses Chromium');
  await openDiary(page);
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) => {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  };
  const main = page.locator('main');
  const left = () => indicatorPosition(page);
  await touch('touchStart', 310, 300);
  for (const x of [295, 270, 240]) await touch('touchMove', x, 301);
  await expect.poll(left).toBeGreaterThan(0.1);
  const halfway = await left();
  await touch('touchMove', 155, 301);
  await expect.poll(left).toBeGreaterThan(halfway);
  await touch('touchEnd', 155, 301);
  await expect(main).toHaveAttribute('data-tab', 'schedule');
  await page.waitForTimeout(330);
  await touch('touchStart', 235, 530);
  for (const y of [500, 460, 370, 260, 150]) await touch('touchMove', 232, y);
  await touch('touchEnd', 232, 150);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20);
  await expect(main).toHaveAttribute('data-tab', 'schedule');
  const bar = (await page.locator('.fit-nav').boundingBox())!;
  const y = bar.y + bar.height / 2;
  const glass = page.locator('.fit-nav .fit-lens-window');
  await touch('touchStart', 120, y);
  for (const x of [140, 180, 210, 265, 325]) await touch('touchMove', x, y);
  await expect.poll(left).toBeGreaterThan(3.6);
  const rightEdge = page.viewportSize()!.width - 1;
  await touch('touchMove', rightEdge, y);
  await expect.poll(async () => (await glass.boundingBox())!.x).toBeGreaterThan(bar.x + bar.width - 74);
  for (const x of [240, 150, 40, 1]) await touch('touchMove', x, y);
  await expect.poll(left).toBeCloseTo(0, 1);
  await expect.poll(async () => (await glass.boundingBox())!.x).toBeLessThan(bar.x - 4);
  await expect(main).toHaveAttribute('data-tab', 'schedule');
  for (const x of [120, 263, rightEdge]) await touch('touchMove', x, y);
  await touch('touchEnd', rightEdge, y);
  await expect(main).toHaveAttribute('data-tab', 'coach');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Workout focus stays readable on hover and selection in both themes', async ({ page, browserName }) => {
  const { errors } = await openDiary(page);
  await page.setViewportSize({ width: 360, height: 720 });
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByTitle('Тёмная тема').click();
    await page.getByTitle('График тренировок').first().click();
    await page.getByTitle('Сгенерировать индивидуальный ИИ-план').click();
    const dialog = page.getByRole('dialog', { name: 'ИИ-генератор тренировок' });
    await expect(dialog.locator('.fit-plan-choice[aria-pressed=true]')).toHaveCount(1);
    await expect(dialog.locator('.fit-place svg')).toHaveCount(3);
    await expect(dialog).not.toContainText(/\p{Extended_Pictographic}/u);
    const focus = dialog.locator('.fit-plan-choice').nth(2);
    await focus.hover();
    const contrast = () =>
      focus.evaluate((el) => {
        const luminance = (rgb: string) =>
          rgb
            .match(/\d+/g)!
            .slice(0, 3)
            .reduce((sum, c, i) => {
              const v = Number(c) / 255;
              return (
                sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
              );
            }, 0);
        const style = getComputedStyle(el);
        const a = luminance(style.color),
          b = luminance(style.backgroundColor);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
    await page.waitForTimeout(230);
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    await focus.click();
    await expect(focus).toHaveAttribute('aria-pressed', 'true');
    await expect(focus.locator('svg')).toHaveCount(1);
    await page.waitForTimeout(230);
    expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/focus-' + theme + '.png' });
    await page.setViewportSize({ width: 320, height: 540 });
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await dialog.getByRole('button', { name: 'На улице' }).click();
    await expect(dialog.getByRole('button', { name: 'На улице' })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Создать ИИ-план', exact: true })).toBeInViewport();
    await dialog.getByRole('button', { name: 'Закрыть генератор' }).click();
    await page.setViewportSize({ width: 360, height: 720 });
    await page.getByTitle('Дневник').first().click();
  }
  expect(errors).toEqual([]);
});

test('Server reminder plan saves per slot, restores after a fresh launch, no client repeats and can be disabled', async ({
  page,
  browserName,
}) => {
  await page.clock.install({ time: await page.evaluate(() => new Date().setHours(13, 59, 0, 0)) });
  const { errors } = await openDiary(page);
  let plan: any = null;
  let sends = 0;
  let fail = false;
  await page.route('**/api/health', (r) =>
    r.fulfill({ json: { telegramNotifications: true, telegramSchedule: true } }),
  );
  await page.route('**/api/telegram/session', (r) => r.fulfill({ json: { tag: 'test-pair', plan } }));
  await page.route('**/api/telegram/notify', (r) => {
    sends++;
    return r.fulfill({ json: { tag: 'test-pair' } });
  });
  await page.route('**/api/telegram/schedule', (r) => {
    const data = r.request().postDataJSON();
    expect(data.initData).toBe('test');
    expect(data.chat).toBeUndefined();
    expect(data.uid).toBeUndefined();
    if (fail) return r.fulfill({ status: 503, body: '' });
    plan = data.action === 'off' ? null : data.plan;
    return r.fulfill({ json: { tag: 'test-pair', ok: true, plan } });
  });
  await page.setViewportSize({ width: 360, height: 720 });
  await page.getByTitle('Тёмная тема').click();
  await page.getByTitle('Профиль и настройки').click();
  const area = page.locator('.fit-reminders');
  const open = area.getByRole('button', { name: /Расписание/ });
  await open.click();
  await area.getByRole('switch', { name: 'Завтрак' }).check();
  const water = area.getByLabel('Время · Вода днём');
  await water.fill('11:32');
  await area.getByRole('switch', { name: 'Шаги' }).uncheck();
  await water.scrollIntoViewIfNeeded();
  if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
    await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/reminders.png' });
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await area.getByText('Включить и проверить').click();
  await expect(area.getByText('Тестовое сообщение отправлено.')).toBeVisible();
  expect(plan.times.water).toBe('11:32');
  expect(plan.times.breakfast).toBe('08:30');
  expect(plan.times.steps).toBeNull();
  await page.clock.fastForward(5 * 60000);
  expect(sends).toBe(1);
  await water.fill('11:43');
  await area.getByText('Сохранить расписание').click();
  await expect(area.getByText('Расписание сохранено.')).toBeVisible();
  await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('fitai_telegram_reminders'))
      .forEach((k) => localStorage.removeItem(k)),
  );
  await page.reload();
  await page.getByTitle('Профиль и настройки').click();
  await expect(area.getByText('Отключить', { exact: true })).toBeVisible();
  await open.click();
  await expect(water).toHaveValue('11:43');
  fail = true;
  await area.getByText('Отключить', { exact: true }).click();
  await expect(area.getByRole('status')).toContainText('не подтверждены');
  expect(plan).not.toBeNull();
  fail = false;
  await area.getByText('Отключить', { exact: true }).click();
  await expect(area.getByText('Напоминания отключены.')).toBeVisible();
  expect(plan).toBeNull();
  expect(sends).toBe(1);
  expect(errors).toEqual([]);
});
test('Linked sessions refresh without changing the user snapshot or duplicating a workout', async ({
  page,
}) => {
  const { getRow, errors } = await openDiary(page);
  let duration = 44;
  await page.route('**/api/antigravity/feed', (r) => {
    expect(r.request().headers().authorization).toBe('Bearer test');
    expect(r.request().postData()).toBeNull();
    return r.fulfill({
      json: {
        linked: true,
        workouts: [
          {
            linked: true,
            id: 'ag:test:7',
            title: 'Силовая А',
            duration_minutes: duration,
            date: '2026-01-04',
            calories_unknown: true,
            calories_burned: 0,
            set_count: 4,
            tonnage: 420,
          },
        ],
      },
    });
  });
  await page.getByTitle('График тренировок').click();
  const panel = page.locator('.fit-linked');
  await panel.getByText('История тренировок').click();
  await expect(panel.getByText(/44 мин/)).toBeVisible();
  duration = 51;
  await panel.getByLabel('Обновить тренировки').click();
  await expect(panel.getByText(/51 мин/)).toBeVisible();
  await expect(panel.getByText('Силовая А')).toHaveCount(1);
  await panel.getByText('Силовая А').click();
  await expect(page.getByText(/420 кг/)).toBeVisible();
  await expect(page.getByText('Силовая А')).toHaveCount(1);
  expect(getRow()).toBeNull();
  expect(errors).toEqual([]);
});

test('Program editor, searchable sheets and AI day preview preserve linked data', async ({ page }, info) => {
  const { errors } = await openDiary(page);
  const exerciseNames = [
    'Жим штанги лёжа',
    'Жим гантелей на наклонной',
    'Тяга гантели',
    'Приседания',
    'Планка',
    'Подтягивания',
    'Скручивания',
    'Тяга блока',
    'Болгарские выпады',
    'Разгибание рук на блоке',
    'Сгибание ног лёжа',
    'Гиперэкстензия',
  ];
  const exercises = exerciseNames.map((name, i) => ({
    name,
    id: 'ex' + i,
    group: i === 4 ? 'core' : 'chest',
    timed: i === 4,
    equipment: 'barbell',
  }));
  const original = {
    id: 'original',
    name: 'Силовая программа',
    schedule: [1],
    active: true,
    revision: 0,
    entries: [{ day: 1, exercise: 'ex0', sets: 3, target: '6–8', rest: 90, weight: 55 }],
  };
  let plans: any[] = [original],
    requests: any[] = [],
    lost = false;
  await page.route('**/api/antigravity/feed', (r) => r.fulfill({ json: { linked: true, workouts: [] } }));
  await page.route('**/api/antigravity/training', (r) => {
    const body = r.request().postDataJSON();
    if (body.action === 'load')
      return r.fulfill({ json: { plans, exercises, goals: [], sessions: [], records: [] } });
    if (body.action === 'adapt') {
      expect(body.entries.every((e: any) => !('weight' in e))).toBe(true);
      return r.fulfill({ json: { proposal: [{ exercise: 'ex4', sets: 3, target: '45 сек', rest: 30 }] } });
    }
    expect(body.action).toBe('program');
    const p = body.program;
    requests.push(p);
    if (lost) return r.fulfill({ status: 409, json: {} });
    plans = [
      { ...p, active: true, revision: p.revision + 1 },
      ...plans.filter((x) => x.id !== p.id).map((x) => ({ ...x, active: false })),
    ];
    return r.fulfill({ json: { programId: p.id, plans } });
  });
  const shot = async (name: string) => {
    if (process.env.FITAI_SCREENSHOTS && info.project.name === 'chromium') {
      await page.waitForTimeout(370);
      await page.screenshot({ path: process.env.FITAI_SCREENSHOTS + '/pe-' + name + '.png' });
    }
  };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const option = (name: string) => page.getByRole('option', { name, exact: true });
  await page.getByTitle('Тёмная тема').click();
  await page.getByTitle('График тренировок').click();
  await button('Редактировать').click();
  await expect(page.getByLabel('Рабочий вес, кг')).toHaveValue('55');
  await button('Создать копию').click();
  await page.getByLabel('Название программы').fill('Дом и зал');
  await page.getByLabel('Рабочий вес, кг').fill('57,5');
  await page.getByLabel('Подходы', { exact: true }).fill('4');
  await page.getByLabel('Повторы', { exact: true }).fill('9');
  await page.locator('.pe-panel').evaluate((el) => el.scrollTo(0, 0));
  await shot('editor');
  await button('Добавить день').click();
  await button('Добавить упражнение').click();
  await shot('menu');
  await page.getByLabel('Поиск по списку').fill('гант');
  await option('Тяга гантели').click();
  await page.locator('.pe-panel .pe-ai').click();
  await page.locator('.pe-panel textarea').fill('На кор и без прыжков');
  await button('Предложить тренировку').click();
  await expect(page.locator('.pe-preview')).toContainText('45 сек');
  expect(requests.length).toBe(0);
  await button('Применить к дню').click();
  await page.locator('button.pe-active').click();
  await button('Сохранить программу').click();
  await expect(page.getByText('Программа сохранена в FitAI и Antigravity')).toBeVisible();
  expect(requests[0].entries[0]).toMatchObject({ weight: 57.5, sets: 4, target: '9' });
  expect(requests[0].entries[1]).toMatchObject({ exercise: 'ex4', target: '45 сек' });
  expect(requests[0].id).not.toBe('original');
  await button('День 1').click();
  await button('Начать тренировку').click();
  await expect(page.getByLabel('Вес 4', { exact: true })).toHaveValue('57.5');
  await expect(page.getByLabel('Повторы 1', { exact: true })).toHaveValue('9');
  await button('Свернуть').click();
  await page.setViewportSize({ width: 320, height: 710 });
  await button('Редактировать').click();
  await button('Упражнение 1').click();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(page.locator('.fit-picker')).toHaveCount(0);
  await expect(page.locator('.pe-panel')).toBeVisible();
  expect(await page.locator('.pe-panel').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await button('Упражнение 1').click();
  await option('Тяга блока').click();
  await expect(page.getByLabel('Рабочий вес, кг')).toHaveValue('');
  lost = true;
  await button('Сохранить программу').click();
  await expect(page.getByText(/Программа изменилась на другом устройстве/)).toBeVisible();
  expect(requests[1].revision).toBe(1);
  expect(errors).toEqual([]);
});

test('Profile activity changes the visible daily budget', async ({ page }) => {
  await openDiary(page);
  await page.getByTitle('Профиль и настройки').click();
  const profile = page.getByRole('dialog', { name: 'Профиль и цели' });
  await profile.locator('#fit-age').fill('30');
  await profile.locator('#fit-weight').fill('80');
  await profile.locator('#fit-height').fill('180');
  await profile.locator('#fit-goal').click();
  await page.getByRole('option', { name: 'Поддержание формы' }).click();
  await profile.locator('#fit-activity').click();
  await page.getByRole('option', { name: /Легкая/ }).click();
  await expect(profile.locator('#fit-calories')).toHaveValue('2448');
  await profile.locator('#fit-activity').click();
  await page.getByRole('option', { name: /Умеренная/ }).click();
  await expect(profile.locator('#fit-calories')).toHaveValue('2759');
  await profile.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.locator('.fit-energy summary small').first()).toHaveText(/из 2\s759/);
});

test('Scanner result keeps ingredients, calories, macros and the save action readable', async ({
  page,
  browserName,
}) => {
  await openDiary(page);
  const per100 = { calories: 100, proteins_g: 5, fats_g: 4, carbs_g: 11, fiber_g: 1 };
  await page.route('**/api/gemini/analyze-food', (r) =>
    r.fulfill({
      json: {
        title: 'Миндаль и натуральный йогурт с кусочками фруктов',
        meal_type: 'snack',
        confidence: 0.6,
        health_tip: 'Вес порции определён по фотографии. Проверьте вес миндаля и уточните состав йогурта.',
        components: [
          { name: 'Миндаль', grams: 30, per100 },
          { name: 'Натуральный йогурт с кусочками фруктов и ягодами', grams: 120, per100 },
        ],
        calories: 150,
        macros: { proteins_g: 7.5, fats_g: 6, carbs_g: 16.5, fiber_g: 1.5 },
      },
    }),
  );
  await page.getByTitle('Тёмная тема').click();
  await page.getByText('Фото еды', { exact: true }).click();
  await page
    .locator('input[accept="image/*"][multiple]')
    .first()
    .setInputFiles('public/android-chrome-192x192.png');
  await page.getByText(/Проанализировать еду/).click();
  const panel = page.locator('.scan-editor');
  await expect(panel.locator('.scan-comment')).toBeVisible();
  await expect(panel.locator('.meal-contribution')).toContainText('80% калорий');
  for (const width of [320, 375, 448]) {
    await page.setViewportSize({ width, height: 812 });
    const sizes = await panel.evaluate((el) =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          '.portion-name, .portion-name small, .nutrition-fields label, .nutrition-fields input, .scan-comment, .editor-action, .food-portions, .portion-scale',
        ),
      ).map((n) => ({ width: n.clientWidth, overflow: n.scrollWidth - n.clientWidth })),
    );
    expect(
      sizes.every((n) => n.width >= 68 && n.overflow <= 1),
      JSON.stringify(sizes),
    ).toBeTruthy();
    expect(
      await panel
        .locator('.portion-name')
        .first()
        .evaluate((n) => n.clientHeight),
    ).toBeLessThan(56);
    await expect(panel.locator('.nutrition-fields input')).toHaveCount(5);
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium') {
      await panel.locator('.food-portions').evaluate((n) => n.scrollIntoView());
      await page.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/portion-' + width + '.png',
        animations: 'disabled',
      });
      await panel
        .locator('.editor-action')
        .last()
        .evaluate((n) => n.scrollIntoView({ block: 'end' }));
      await page.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/macros-' + width + '.png',
        animations: 'disabled',
      });
    }
  }
  await page.getByLabel('Общий вес без посуды, г').fill('300');
  await page.getByRole('button', { name: 'Пересчитать', exact: true }).click();
  await expect(page.getByLabel('Миндаль, г')).toHaveValue('60');
  await expect(page.getByLabel('ккал', { exact: true })).toHaveValue('300');
  await expect(page.getByLabel('Белки, г', { exact: true })).toHaveValue('15');
});

test('Meal card fits on small screens and scales saved macros', async ({ page, browserName }) => {
  const { getRow, errors } = await openDiary(page);
  await page.getByTitle('Добавить запись').click();
  await page.getByText('Вручную', { exact: true }).click();
  await page.getByLabel('Название блюда').fill('Пельмени со сметаной');
  for (const [name, value] of [
    ['ккал', '650'],
    ['Белки, г', '28'],
    ['Жиры, г', '26'],
    ['Углеводы, г', '72'],
    ['Клетчатка, г', '2'],
  ])
    await page.getByLabel(name, { exact: true }).fill(value);
  await page.getByText('Сохранить в дневник', { exact: true }).click();
  await closeAddMenu(page);
  const card = page.getByRole('dialog', { name: 'Пельмени со сметаной' });
  for (const width of [320, 390, 448]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 812 });
    if (width === 390) await page.getByTitle('Тёмная тема').click();
    await page.locator('.fit-product').first().click();
    await expect(card).toBeVisible();
    expect(await card.locator('.meal-sheet').evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true);
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await page.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/meal-' + width + '.png',
        animations: 'disabled',
      });
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
  }
  await page.locator('.fit-product').first().click();
  await card.getByLabel('Добавить в избранное').click();
  await expect(card.getByLabel('Удалить из избранного')).toBeVisible();
  await card.getByLabel('Уменьшить порцию').click();
  await card.getByLabel('Уменьшить порцию').click();
  await expect(card.getByText('325', { exact: true })).toBeVisible();
  await card.getByText('Сохранить порцию').click();
  await expect.poll(() => getRow()?.payload.meals[0].calories).toBe(325);
  expect(getRow().payload.meals[0].proteins_g).toBe(14);
  await page.locator('.fit-product').first().click();
  await card.getByLabel('Удалить блюдо').click();
  await card.getByText('Отмена').click();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(card).toHaveCount(0);
  expect(errors).toEqual([]);
});
test('Fasting timer separates active goals from future plans and displays the actual week', async ({
  page,
  browserName,
}) => {
  const { getRow, errors } = await openDiary(page);
  const shots = process.env.FITAI_SCREENSHOTS;
  const capture = async (name: string, locator = '.fit-fasting') => {
    if (shots && browserName === 'chromium') {
      if (locator === '.fit-fasting')
        await page
          .locator(locator)
          .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.locator(locator).screenshot({ path: shots + '/' + name + '.png', animations: 'disabled' });
    }
  };
  await page.setViewportSize({ width: 390, height: 812 });
  await page.getByTitle('Тёмная тема').click();
  const banner = page.locator('#fasting-banner-card');
  const menu = page.getByRole('dialog', { name: 'Схема голодания' });
  await capture('timer-idle');
  await page.locator('#fasting-plan-selector-btn').click();
  await menu.getByRole('button', { name: '14:10' }).click();
  await menu.getByLabel('Уменьшить на 1 час').click();
  await expect(menu.getByRole('slider', { name: 'Часы голодания' })).toHaveValue('13');
  await capture('timer-plan', '.fast-dialog');
  await menu.getByText('Сохранить 13:11').click();
  await expect.poll(() => getRow()?.payload.profile.preferred_fasting_plan).toBe('13:11');
  await page.locator('#start-fasting-btn').click();
  await expect(banner.getByRole('timer')).toBeVisible();
  await expect.poll(() => getRow()?.payload.fasting_logs[0]?.status).toBe('active');
  await page.locator('#fasting-plan-selector-btn').click();
  await menu.getByRole('button', { name: '16:8' }).click();
  await menu.getByText('Сохранить 16:8').click();
  await expect(banner).toContainText('Далее · 16:8');
  await expect(page.locator('#fasting-plan-selector-btn')).toHaveText('13:11');
  await page.locator('#end-fasting-btn').click();
  await expect(banner).toContainText('Окно питания');
  await expect.poll(() => getRow()?.payload.fasting_logs[0]?.status).toBe('failed');
  await expect(banner.getByRole('timer')).toHaveText(/^(10|11):/);
  await expect(page.locator('#fasting-plan-selector-btn')).toHaveText('13:11');
  await capture('timer-eating');
  const history = async (elapsed: number) => {
    await page.evaluate((elapsed) => {
      const hour = 3600000;
      const logs = [elapsed, 14, 9, 16, 12, 15, 14].map((h, i) => {
        const start = Date.now() - (24 * i + h) * hour - (i ? 7 : 0) * hour;
        return {
          id: 'session' + i,
          target_hours: 14,
          start_time: new Date(start).toISOString(),
          end_time: new Date(start + (i ? h : 14) * hour).toISOString(),
          status: !i ? 'active' : h >= 14 ? 'completed' : 'failed',
        };
      });
      window.dispatchEvent(new CustomEvent('calzen_fasting_updated', { detail: { logs } }));
    }, elapsed);
  };
  await history(6.7);
  await expect(banner.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '47');
  await capture('timer-active');
  await page.getByTitle('История голодания').click();
  const dialog = page.getByRole('dialog', { name: 'История голодания' });
  await expect(dialog.locator('li')).toHaveCount(7);
  await capture('timer-week', '.fast-dialog');
  await dialog.getByText('Цель достигнута', { exact: true }).first().click();
  await expect(dialog.locator('.fast-log')).toHaveCount(4);
  await dialog.getByLabel('Закрыть', { exact: true }).click();
  await history(15.5);
  await expect(banner).toContainText('Цель достигнута');
  await capture('timer-done');
  await page.setViewportSize({ width: 320, height: 480 });
  await capture('timer-small');
  await page.locator('#fasting-plan-selector-btn').click();
  expect(await menu.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await menu.getByText('История за 7 дней').click();
  await expect(dialog).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('tg-back')));
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Diary weight compares only earlier measurements and asks before deleting', async ({
  page,
  browserName,
}) => {
  const { getRow, errors, write } = await openDiary(page);
  await page.getByTitle('Тёмная тема').click();
  await expect.poll(() => getRow()?.payload.profile.is_dark_mode).toBe(true);
  const row = getRow();
  const weights = [84.7, 85.1, 84.8, 85.5, 85.7, 85, 86.2].map((weight_kg, i) => {
    const date = new Date();
    date.setDate(date.getDate() - i);
    return {
      weight_kg,
      date: [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-'),
      logged_at: '18:58',
      id: 'w' + i,
    };
  });
  const meals = [
    {
      title: 'Пельмени со сметаной',
      meal_type: 'lunch',
      logged_at: '18:38',
      calories: 650,
      proteins_g: 28,
      fats_g: 26,
      carbs_g: 72,
      fiber_g: 2,
      id: 'm1',
      date: weights[0].date,
      ai_comment:
        'На тарелке около 15 пельменей, часть лежит под сметаной.\nЖирность сметаны по фото определить сложно, от неё зависит содержание жиров.',
      ai_contribution: { name: 'Пельмени', percent: 92 },
    },
  ];
  write({ ...row, version: row.version + 1, payload: { ...row.payload, weights, meals } });
  await page.reload();
  const weight = page.locator('.weigh-row');
  await expect(weight).toContainText('84,7 кг');
  await expect(weight).toContainText('−0,4 кг');
  await expect(weight.locator('svg.weigh-trend')).toHaveCount(1);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await weight.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await page.locator('.fit-feed-list').screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/weight-' + width + '.png',
        animations: 'disabled',
      });
  }
  await page.locator('.fit-product').first().click();
  await expect(page.locator('.meal-note')).toContainText('92% калорий');
  if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
    await page
      .locator('.meal-sheet')
      .screenshot({ path: process.env.FITAI_SCREENSHOTS + '/note.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await weight.getByTitle('Удалить замер веса').click();
  await weight.getByLabel('Отменить удаление замера').click();
  await expect(weight).toBeVisible();
  await weight.getByTitle('Удалить замер веса').click();
  await weight.getByLabel('Подтвердить удаление замера').click();
  await expect(weight).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Weight chart tracks daily readings and the history preserves every measurement', async ({
  page,
  browserName,
}) => {
  const { getRow, errors, write } = await openDiary(page);
  await page.getByTitle('Тёмная тема').click();
  await expect.poll(() => getRow()?.payload.profile.is_dark_mode).toBe(true);
  const row = getRow();
  const offsets = [0, 0, 1, 2, 4, 6, 8, 11, 12, 16, 19, 21, 24, 27, 30, 31, 45, 95];
  const weights = [
    84.7, 85.1, 84.8, 85.3, 85.2, 85.8, 86.2, 85.6, 85.9, 86.5, 86.1, 86.4, 87.1, 86.9, 87.1, 87.6, 88, 88.2,
  ].map((weight_kg, i) => {
    const date = new Date();
    date.setDate(date.getDate() - offsets[i]);
    return {
      weight_kg,
      date: [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-'),
      logged_at: i === 0 ? '18:58' : '08:15',
      id: 'w' + i,
    };
  });
  write({
    ...row,
    version: row.version + 1,
    payload: { ...row.payload, profile: { ...row.payload.profile, target_weight_kg: 78 }, weights },
  });
  await page.reload();
  await page.setViewportSize({ width: 390, height: 900 });
  await page.getByTitle('Добавить запись').click();
  await page.locator('[data-entry-key=weight]').click();
  const card = page.locator('.fit-entry-card');
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const shot = async (name: string) => {
    if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
      await card.screenshot({
        path: process.env.FITAI_SCREENSHOTS + '/mass-' + name + '.png',
        animations: 'disabled',
      });
  };
  const input = card.locator('#weight-value');
  await expect(input).toHaveValue('84.7');
  await input.fill('84,3');
  await expect(card.locator('#mass-help')).toContainText('−0,4 кг');
  await input.blur();
  await shot('editor');
  await input.fill('0');
  await expect(card.getByText('Сохранить замер')).toBeDisabled();
  await input.fill('299,9');
  await expect(card.getByLabel('Добавить 100 г')).toBeDisabled();
  await input.fill('84,3');
  const panel = card.locator('.mass-panel');
  const plot = panel.getByRole('slider');
  await expect(plot).toHaveAttribute('aria-valuemax', '13');
  await expect(panel.locator('.mass-period')).toContainText('−2,2 кг');
  for (const [range, count] of [
    ['7 дней', '5'],
    ['90 дней', '16'],
    ['Всё время', '17'],
  ]) {
    await panel.getByText(range, { exact: true }).click();
    await expect(plot).toHaveAttribute('aria-valuemax', count);
  }
  await plot.press('ArrowLeft');
  await expect(panel.locator('.mass-summary')).toContainText('84,8 кг');
  await plot.press('End');
  await expect(panel.locator('.mass-summary')).toContainText('84,7 кг');
  await plot.click({ position: { x: 6, y: 40 } });
  await expect(panel.locator('.mass-summary')).toContainText('88,2 кг');
  await panel.getByText('История').click();
  const list = panel.locator('.mass-row');
  await expect(list).toHaveCount(12);
  await expect(list.first()).toContainText('18:58');
  await expect(list.first()).toContainText('−0,4 кг');
  await expect(list.nth(1)).toContainText('85,1 кг');
  await panel.locator('.mass-tabs').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await shot('history');
  await list.first().getByTitle('Удалить замер').click();
  await panel.getByText('Отмена').click();
  await panel.getByText('Показать ещё').click();
  await expect(list).toHaveCount(18);
  await page.setViewportSize({ width: 320, height: 570 });
  const noOverflow = async () =>
    expect(
      await card.locator('.fit-entry-content').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  await noOverflow();
  await panel.getByText('Динамика веса').click();
  await noOverflow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(panel.locator('.mass-line')).toHaveCSS('animation-name', 'none');
  await expect(input).toHaveValue('84,3');
  await page.getByLabel('Закрыть замеры').click();
  await closeAddMenu(page);
  expect(getRow().payload.weights).toHaveLength(18);
  await page.getByTitle('Светлая тема').click();
  await page.getByTitle('Графики прогресса').click();
  const progress = page.locator('.fit-month .mass-panel');
  await expect(progress.locator('.mass-summary')).toContainText('84,7 кг');
  await page.setViewportSize({ width: 390, height: 900 });
  await progress.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
    await progress.screenshot({
      path: process.env.FITAI_SCREENSHOTS + '/mass-progress.png',
      animations: 'disabled',
    });
  await progress.getByRole('slider').press('Home');
  await progress.getByText(/Открыть дневник за/).click();
  await expect(page.locator('.weigh-row')).toContainText('86,9 кг');
  await page.getByTitle('Открыть замеры веса').click();
  await expect(page.locator('#weight-value')).toHaveValue('86.9');
  await expect(page.locator('.diary-editor .mass-summary')).toContainText('86,9 кг');
  if (process.env.FITAI_SCREENSHOTS && browserName === 'chromium')
    await page
      .locator('.diary-editor')
      .screenshot({ path: process.env.FITAI_SCREENSHOTS + '/mass-direct.png', animations: 'disabled' });
  await page.getByLabel('Закрыть замеры').click();
  expect(errors).toEqual([]);
});

test('Arc dials follow pointer movement, keep the timer and steps as drafts and support keyboard input', async ({
  page,
  browserName,
}) => {
  const { getRow, errors } = await openDiary(page);
  await page.setViewportSize({ width: 390, height: 812 });
  await page.getByTitle('Тёмная тема').click();
  await expect.poll(() => getRow()?.payload.profile.is_dark_mode).toBe(true);
  const before = structuredClone(getRow());
  const shot = async (name: string, selector: string) => {
    if (process.env.FITAI_SCREENSHOTS)
      await page
        .locator(selector)
        .screenshot({
          path: process.env.FITAI_SCREENSHOTS + '/arc-' + name + '-' + browserName + '.png',
          animations: 'disabled',
        });
  };
  const arc = async (mode: 'steps' | 'hours') => {
    const hours = mode === 'hours';
    const node = page.locator(hours ? '.fast-dial' : '.step-arc');
    await node.scrollIntoViewIfNeeded();
    const box = (await node.boundingBox())!;
    const point = (degree: number) => {
      const a = (degree * Math.PI) / 180;
      const r = box.width * (hours ? 50 / 132 : 115 / 296);
      return {
        x: box.x + box.width / 2 + r * Math.sin(a),
        y: box.y + box.height * (hours ? 0.5 : 144 / 174) - r * Math.cos(a),
      };
    };
    const tap = async (angle: number) => {
      const p = point(angle);
      await page.mouse.click(p.x, p.y);
    };
    const drag = async (from: number, to: number) => {
      const start = point(from);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      for (let i = 1; i <= 16; i++) {
        const p = point(from + (i * (to - from)) / 16);
        await page.mouse.move(p.x, p.y);
      }
      await expect(node).toHaveAttribute('data-dragging', 'true');
      await expect(node.locator('.arc-hand')).toHaveCSS('transition-duration', '0s');
      await page.mouse.up();
      await expect(node).not.toHaveAttribute('data-dragging', 'true');
    };
    return { node, drag, tap };
  };
  await page.getByTitle('Добавить запись').click();
  await page.locator('[data-entry-key=steps]').click();
  await page
    .locator('.fit-entry-card')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const steps = await arc('steps');
  const input = page.getByLabel('Шагов за день');
  const goal = Number(await steps.node.getAttribute('aria-valuemax'));
  await steps.tap(0);
  await expect(input).toHaveValue(String(goal / 2));
  await steps.drag(0, 90);
  await expect(input).toHaveValue(String(goal));
  await steps.drag(90, -45);
  await expect(input).toHaveValue(String(goal / 4));
  await steps.node.press('Home');
  await expect(input).toHaveValue('0');
  await steps.node.press('End');
  await page.getByLabel('Добавить 500 шагов').click();
  await expect(input).toHaveValue(String(goal + 500));
  await input.fill('5432');
  await input.blur();
  await shot('steps', '.fit-entry-card');
  await page.getByLabel('К способам записи').click();
  await closeAddMenu(page);
  await page.getByTitle('Настроить часы и схему голодания').click();
  const menu = page.getByRole('dialog', { name: 'Схема голодания' });
  await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const dial = await arc('hours');
  const range = menu.getByRole('slider', { name: 'Часы голодания' });
  await dial.tap(180);
  await expect(range).toHaveValue('12');
  await dial.drag(180, 270);
  await expect(range).toHaveValue('18');
  await expect(menu.getByRole('button', { name: '18:6', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dial.drag(270, 375);
  await expect(range).toHaveValue('24');
  await dial.drag(360, 110);
  await expect(range).toHaveValue('8');
  await dial.node.press('ArrowUp');
  await expect(range).toHaveValue('9');
  await range.press('ArrowRight');
  await expect(dial.node).toHaveAttribute('aria-valuenow', '10');
  await menu.getByRole('button', { name: '16:8', exact: true }).click();
  await expect(dial.node).toHaveAttribute('aria-valuenow', '16');
  await shot('plan', '.fast-dialog');
  await page.setViewportSize({ width: 320, height: 500 });
  await shot('compact', '.fast-dialog');
  expect(await menu.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  expect(getRow()).toEqual(before);
  await page.setViewportSize({ width: 390, height: 812 });
  await page.getByTitle('Профиль и настройки').click();
  const profile = page.getByRole('dialog', { name: 'Профиль и цели' });
  await profile
    .locator('.fast-dial')
    .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const embedded = await arc('hours');
  await embedded.drag(240, 195);
  await expect(profile.getByRole('slider', { name: 'Часы голодания' })).toHaveValue('13');
  await shot('profile', '.fit-profile .fast-plan');
  expect(getRow()).toEqual(before);
  expect(errors).toEqual([]);
});

test('Arc dials capture touch around the curve without dismissing the sheet or scrolling', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Native touch injection uses Chromium');
  const { getRow, errors } = await openDiary(page);
  await page.setViewportSize({ width: 320, height: 560 });
  const device = await page.context().newCDPSession(page);
  const rotate = async (hours: boolean, from: number, to: number, cancel = false) => {
    const node = page.locator(hours ? '.fast-dial' : '.step-arc');
    await node.scrollIntoViewIfNeeded();
    const box = (await node.boundingBox())!;
    const radius = box.width * (hours ? 50 / 132 : 115 / 296);
    for (let i = 0; i <= 12; i++) {
      const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180;
      await device.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [
          {
            x: box.x + box.width / 2 + radius * Math.sin(a),
            y: box.y + box.height * (hours ? 0.5 : 144 / 174) - radius * Math.cos(a),
            id: 1,
          },
        ],
      });
    }
    await expect(node).toHaveAttribute('data-dragging', 'true');
    await device.send('Input.dispatchTouchEvent', {
      type: cancel ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    });
    await expect(node).not.toHaveAttribute('data-dragging', 'true');
  };
  await page.getByTitle('Записать шаги').click();
  const sheet = page.locator('.fit-sheet');
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const field = page.getByLabel('Шагов за день');
  const max = Number(await page.locator('.step-arc').getAttribute('aria-valuemax'));
  await rotate(false, -90, 0);
  await expect(field).toHaveValue(String(max / 2));
  await rotate(false, 0, 90, true);
  await expect(field).toHaveValue(String(max / 2));
  await rotate(false, 0, 90);
  await expect(field).toHaveValue(String(max));
  await expect(page.locator('[data-pull-ready]')).toHaveCount(0);
  expect(getRow()).toBeNull();
  await sheet.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect.poll(() => Object.values(getRow()?.payload.steps || {})).toEqual([max]);
  await expect(sheet).toHaveCount(0);
  await page.getByTitle('Настроить часы и схему голодания').click();
  const dialog = page.locator('.fast-dialog');
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => {}));
  const top = await dialog.evaluate((el) => el.scrollTop);
  await rotate(true, 240, 135);
  await expect(page.getByLabel('Часы голодания')).toHaveValue('9');
  expect(await dialog.evaluate((el) => el.scrollTop)).toBe(top);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The shared reduced-motion rule uses 0.01ms for transitions.
  await expect
    .poll(() =>
      dialog.locator('.arc-hand').evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration)),
    )
    .toBeLessThan(0.001);
  await dialog.getByText('Сохранить 9:15').click();
  await expect.poll(() => getRow()?.payload.profile.preferred_fasting_plan).toBe('9:15');
  expect(errors).toEqual([]);
});

test('Dock stretches past both end tabs, resists pulling farther and settles on release', async ({
  page,
  browserName,
}) => {
  const { errors } = await openDiary(page);
  const dock = page.locator('.fit-nav');
  const lens = dock.locator('.fit-lens-window');
  const main = page.locator('main.fit-main');
  const shot = async (label: string) => {
    if (!process.env.FITAI_SCREENSHOTS) return;
    const { width, height } = page.viewportSize()!;
    await page.screenshot({
      path: process.env.FITAI_SCREENSHOTS + '/pull-' + browserName + '-' + width + '-' + label + '.png',
      clip: { x: 0, y: height - 120, width, height: 120 },
    });
  };
  for (const width of [320, 375, 430, 768]) {
    await page.setViewportSize({ width, height: 760 });
    if (width === 375) await page.getByTitle('Тёмная тема').click();
    const first = (await dock.locator('[data-tab=diary]').boundingBox())!;
    const bar = (await dock.boundingBox())!;
    const y = first.y + first.height / 2;
    const cx = first.x + first.width / 2;
    const last = cx + 4 * first.width;
    await page.mouse.move(cx, y);
    await page.mouse.down();
    await expect(dock).toHaveAttribute('data-lifted', 'true');
    const check = async (right: boolean) => {
      const sign = right ? 1 : -1;
      const base = right ? last : cx;
      await page.mouse.move(base, y, { steps: 10 });
      await page.waitForTimeout(500);
      const rest = (await lens.boundingBox())!;
      const centre = rest.x + rest.width / 2;
      const to = right ? width - 1 : 1;
      await page.mouse.move(to, y, { steps: 8 });
      await page.waitForTimeout(450);
      const pulled = (await lens.boundingBox())!;
      const distance = sign * (pulled.x + pulled.width / 2 - centre);
      const rim = (await dock.boundingBox())!;
      await shot(right ? 'right' : 'left');
      expect(distance).toBeGreaterThan(7);
      expect(distance).toBeLessThan(23);
      expect(sign * (rim.x - bar.x)).toBeGreaterThan(0.5);
      expect(pulled.width).toBeLessThan(rest.width - 4);
      expect(pulled.x).toBeGreaterThanOrEqual(-1);
      expect(pulled.x + pulled.width).toBeLessThanOrEqual(width + 1);
      expect(right ? pulled.x + pulled.width - bar.x - bar.width : bar.x - pulled.x).toBeGreaterThan(3);
      await expect(dock.locator('[data-hovered]')).toHaveCSS('opacity', '0');
      await expect(dock.locator('[data-hovered]')).toHaveAttribute('data-tab', right ? 'coach' : 'diary');
      await expect(main).toHaveAttribute('data-tab', 'diary');
      expect(await indicatorPosition(page)).toBeCloseTo(right ? 4 : 0, 1);
    };
    await check(false);
    await check(true);
    await page.mouse.up();
    await expect(main).toHaveAttribute('data-tab', 'coach');
    await expect(lens).toBeHidden();
    await expect.poll(async () => Math.abs((await dock.boundingBox())!.x - bar.x)).toBeLessThan(0.5);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await dock.getByTitle('Дневник').click();
    await expect(main).toHaveAttribute('data-tab', 'diary');
    await expect.poll(() => indicatorPosition(page)).toBeCloseTo(0, 1);
    await page.waitForTimeout(400);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const bar = (await dock.boundingBox())!;
  await page.mouse.move(bar.x + 40, bar.y + 25);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width + 50, bar.y + 25, { steps: 5 });
  await expect(lens).toBeHidden();
  expect((await dock.boundingBox())!.x).toBeCloseTo(bar.x, 1);
  await page.mouse.up();
  await expect(main).toHaveAttribute('data-tab', 'coach');
  expect(errors).toEqual([]);
});
