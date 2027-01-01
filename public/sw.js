// Service Worker for Web Push & PWA Notifications
const CACHE_NAME = 'fit-pwa-v2';
const ASSETS_TO_CACHE = ['/', '/index.html'];

// Embedded Notification Templates with Rotation Dictionary
const NOTIFICATION_TEMPLATES = {
  // Еда (Food) - 5 шаблонов
  food: [
    {
      title: 'Что у нас на тарелке? 📸',
      body: 'Сделай фото еды, а ИИ сам посчитает все калории и БЖУ за пару секунд!',
      tag: 'food-reminder',
      url: '/nutrition'
    },
    {
      title: 'Время подкрепиться! 🥗',
      body: 'Не забудь записать свой прием пищи, чтобы оставаться в рамках своей цели.',
      tag: 'food-reminder',
      url: '/nutrition'
    },
    {
      title: 'Вкусно поели? 🍽️',
      body: 'Самое время зафиксировать это в дневнике. Пара тапов — и питание под контролем!',
      tag: 'food-reminder',
      url: '/nutrition'
    },
    {
      title: 'Твой дневник ждет! 📝',
      body: 'Одно фото или пара слов спасут статистику дня. Запиши, что съел!',
      tag: 'food-reminder',
      url: '/nutrition'
    },
    {
      title: 'Не упускай детали! 🔍',
      body: 'Каждый перекус имеет значение. Добавь еду в трекер для точного анализа.',
      tag: 'food-reminder',
      url: '/nutrition'
    }
  ],

  // Вода (Water) - 5 шаблонов
  water: [
    {
      title: 'Время попить воды! 💧',
      body: 'Твой организм скажет спасибо. Выпей стакан и отметь в трекере.',
      tag: 'water-reminder',
      url: '/water'
    },
    {
      title: 'Как там водный баланс? 🧊',
      body: 'Пора пополнить запасы! Добавь воды в дневник.',
      tag: 'water-reminder',
      url: '/water'
    },
    {
      title: 'Батарейка садится? 🔋',
      body: 'Часто усталость — это просто жажда. Выпей стакан воды и запиши результат!',
      tag: 'water-reminder',
      url: '/water'
    },
    {
      title: 'Зарядись энергией! 🌊',
      body: 'Вода = продуктивность. Сделай пару глотков и занеси их в приложение.',
      tag: 'water-reminder',
      url: '/water'
    },
    {
      title: 'Глоток свежести! 🥤',
      body: 'Не забывай о гидратации для отличного самочувствия и метаболизма.',
      tag: 'water-reminder',
      url: '/water'
    }
  ],

  // Конец голодания (Окно открыто) - 3 шаблона
  fasting_open: [
    {
      title: 'Цель достигнута! 🎯',
      body: 'Время голодания вышло. Твое пищевое окно официально открыто — приятного аппетита!',
      tag: 'fasting-window',
      url: '/fasting'
    },
    {
      title: 'Можно есть! 🍽️',
      body: 'Таймер фастинга завершил отсчет. Начинай свое окно питания!',
      tag: 'fasting-window',
      url: '/fasting'
    },
    {
      title: 'Отличная работа! 🔥',
      body: 'Часы голодания позади. Пора порадовать себя полезным приемом пищи.',
      tag: 'fasting-window',
      url: '/fasting'
    }
  ],

  // Начало голодания (Окно закрыто) - 2 шаблона
  fasting_closed: [
    {
      title: 'Время закрыть холодильник! 🛑',
      body: 'Окно питания закрыто. Начинаем период голодания.',
      tag: 'fasting-window',
      url: '/fasting'
    },
    {
      title: 'Фаст начался! ⏳',
      body: 'Время пищевой паузы пошло. Пей больше воды и следи за самочувствием.',
      tag: 'fasting-window',
      url: '/fasting'
    }
  ],

  // Таймер отдыха (Workout Rest) - 3 шаблона
  workout_rest: [
    {
      title: 'Время вышло! ⚡',
      body: 'Отдых окончен. Берись за вес — следующий подход сам себя не сделает!',
      tag: 'workout-timer',
      url: '/workout'
    },
    {
      title: 'Пора за работу! 🏋️‍♂️',
      body: 'Мышцы восстановились. Возвращаемся к тренировке, погнали!',
      tag: 'workout-timer',
      url: '/workout'
    },
    {
      title: 'Таймер на нуле! 🔔',
      body: 'Хватит отдыхать, пора прогрессировать. Приступай к следующему сету!',
      tag: 'workout-timer',
      url: '/workout'
    }
  ],

  // Шаги (Steps)
  steps: [
    {
      title: 'Как твоя активность за день? 👟',
      body: 'Не забудь обновить или записать шаги в дневник перед сном.',
      tag: 'steps-reminder',
      url: '/activity'
    },
    {
      title: 'Цель по шагам близка! 🚶‍♂️',
      body: 'Зафиксируй вечерний результат и посмотри дневной прогресс калорий.',
      tag: 'steps-reminder',
      url: '/activity'
    }
  ],

  // Реактивация (Reactivation)
  reactivation: [
    {
      title: 'Твой дневник скучает! 🥑',
      body: 'Одно фото еды поможет вернуться в ритм. Твой прогресс ждет тебя!',
      tag: 'reactivation',
      url: '/'
    },
    {
      title: 'Возвращайся к цели! ✨',
      body: 'Даже один записанный прием пищи вернет тебя на путь к результату.',
      tag: 'reactivation',
      url: '/'
    }
  ]
};

// Helper: Pick a random template from category
function getRandomTemplate(category) {
  const list = NOTIFICATION_TEMPLATES[category];
  if (!list || list.length === 0) {
    return {
      title: 'Напоминание от трекера',
      body: 'Пора проверить прогресс в приложении!',
      tag: 'default-reminder',
      url: '/'
    };
  }
  const index = Math.floor(Math.random() * list.length);
  return list[index];
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {
        // Cache failures during local dev are non-fatal
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
    ])
  );
});

// Handle Web Push Notifications from server (VAPID / Supabase Edge Functions)
self.addEventListener('push', (event) => {
  let payload = {};

  try {
    if (event.data) {
      payload = event.data.json();
    }
  } catch (err) {
    if (event.data) {
      payload = { body: event.data.text() };
    }
  }

  // If category is provided, use random template from dictionary
  let template = null;
  if (payload.category && NOTIFICATION_TEMPLATES[payload.category]) {
    template = getRandomTemplate(payload.category);
  }

  const title = payload.title || (template && template.title) || 'Напоминание от трекера';
  const body = payload.body || (template && template.body) || 'Не забудьте зафиксировать свой прогресс!';
  const tag = payload.tag || (template && template.tag) || 'fit-notification';
  const url = payload.url || (payload.data && payload.data.url) || (template && template.url) || '/';

  const options = {
    body,
    icon: payload.icon || '/favicon.ico',
    badge: payload.badge || '/favicon.ico',
    tag,
    vibrate: [200, 100, 200],
    data: { url, ...(payload.data || {}) },
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction)
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Handle messages sent from client app (e.g. background timer scheduling)
self.addEventListener('message', (event) => {
  if (!event.data) return;

  const { type, category, title, body, tag, url, delayMs } = event.data;

  if (type === 'SCHEDULE_NOTIFICATION') {
    const show = () => {
      let tpl = null;
      if (category && NOTIFICATION_TEMPLATES[category]) {
        tpl = getRandomTemplate(category);
      }
      const finalTitle = title || (tpl && tpl.title) || 'Напоминание';
      const finalBody = body || (tpl && tpl.body) || 'Время проверить приложение!';
      const finalTag = tag || (tpl && tpl.tag) || 'timer-notif';
      const finalUrl = url || (tpl && tpl.url) || '/';

      self.registration.showNotification(finalTitle, {
        body: finalBody,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: finalTag,
        vibrate: [200, 100, 200],
        data: { url: finalUrl },
        renotify: true
      });
    };

    if (delayMs && delayMs > 0) {
      setTimeout(show, delayMs);
    } else {
      show();
    }
  }
});

// Handle click on notification (open app or focus existing tab)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing window if open
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      // Otherwise open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
