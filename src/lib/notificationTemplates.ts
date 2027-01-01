// Notification Templates with Rotation and Anti-Spam Management

export type NotificationCategory =
  'food' | 'water' | 'fasting_open' | 'fasting_closed' | 'workout_rest' | 'steps' | 'reactivation';

export interface NotificationTemplate {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  icon?: string;
  tag?: string;
  url?: string;
}

export const NOTIFICATION_TEMPLATES: Record<NotificationCategory, Omit<NotificationTemplate, 'category'>[]> =
  {
    // Еда (Food) - 5 шаблонов
    food: [
      {
        id: 'food_1',
        title: 'Что у нас на тарелке? 📸',
        body: 'Сделай фото еды, а ИИ сам посчитает все калории и БЖУ за пару секунд!',
        tag: 'food-reminder',
        url: '/nutrition',
      },
      {
        id: 'food_2',
        title: 'Время подкрепиться! 🥗',
        body: 'Не забудь записать свой прием пищи, чтобы оставаться в рамках своей цели.',
        tag: 'food-reminder',
        url: '/nutrition',
      },
      {
        id: 'food_3',
        title: 'Вкусно поели? 🍽️',
        body: 'Самое время зафиксировать это в дневнике. Пара тапов — и питание под контролем!',
        tag: 'food-reminder',
        url: '/nutrition',
      },
      {
        id: 'food_4',
        title: 'Твой дневник ждет! 📝',
        body: 'Одно фото или пара слов спасут статистику дня. Запиши, что съел!',
        tag: 'food-reminder',
        url: '/nutrition',
      },
      {
        id: 'food_5',
        title: 'Не упускай детали! 🔍',
        body: 'Каждый перекус имеет значение. Добавь еду в трекер для точного анализа.',
        tag: 'food-reminder',
        url: '/nutrition',
      },
    ],

    // Вода (Water) - 5 шаблонов
    water: [
      {
        id: 'water_1',
        title: 'Время попить воды! 💧',
        body: 'Твой организм скажет спасибо. Выпей стакан и отметь в трекере.',
        tag: 'water-reminder',
        url: '/water',
      },
      {
        id: 'water_2',
        title: 'Как там водный баланс? 🧊',
        body: 'Пора пополнить запасы! Добавь воды в дневник.',
        tag: 'water-reminder',
        url: '/water',
      },
      {
        id: 'water_3',
        title: 'Батарейка садится? 🔋',
        body: 'Часто усталость — это просто жажда. Выпей стакан воды и запиши результат!',
        tag: 'water-reminder',
        url: '/water',
      },
      {
        id: 'water_4',
        title: 'Зарядись энергией! 🌊',
        body: 'Вода = продуктивность. Сделай пару глотков и занеси их в приложение.',
        tag: 'water-reminder',
        url: '/water',
      },
      {
        id: 'water_5',
        title: 'Глоток свежести! 🥤',
        body: 'Не забывай о гидратации для отличного самочувствия и метаболизма.',
        tag: 'water-reminder',
        url: '/water',
      },
    ],

    // Конец голодания (Окно открыто) - 3 шаблона
    fasting_open: [
      {
        id: 'fasting_open_1',
        title: 'Цель достигнута! 🎯',
        body: 'Время голодания вышло. Твое пищевое окно официально открыто — приятного аппетита!',
        tag: 'fasting-window',
        url: '/fasting',
      },
      {
        id: 'fasting_open_2',
        title: 'Можно есть! 🍽️',
        body: 'Таймер фастинга завершил отсчет. Начинай свое окно питания!',
        tag: 'fasting-window',
        url: '/fasting',
      },
      {
        id: 'fasting_open_3',
        title: 'Отличная работа! 🔥',
        body: 'Часы голодания позади. Пора порадовать себя полезным приемом пищи.',
        tag: 'fasting-window',
        url: '/fasting',
      },
    ],

    // Начало голодания (Окно закрыто) - 2 шаблона
    fasting_closed: [
      {
        id: 'fasting_closed_1',
        title: 'Время закрыть холодильник! 🛑',
        body: 'Окно питания закрыто. Начинаем период голодания.',
        tag: 'fasting-window',
        url: '/fasting',
      },
      {
        id: 'fasting_closed_2',
        title: 'Фаст начался! ⏳',
        body: 'Время пищевой паузы пошло. Пей больше воды и следи за самочувствием.',
        tag: 'fasting-window',
        url: '/fasting',
      },
    ],

    // Таймер отдыха (Workout Rest) - 3 шаблона
    workout_rest: [
      {
        id: 'rest_1',
        title: 'Время вышло! ⚡',
        body: 'Отдых окончен. Берись за вес — следующий подход сам себя не сделает!',
        tag: 'workout-timer',
        url: '/workout',
      },
      {
        id: 'rest_2',
        title: 'Пора за работу! 🏋️‍♂️',
        body: 'Мышцы восстановились. Возвращаемся к тренировке, погнали!',
        tag: 'workout-timer',
        url: '/workout',
      },
      {
        id: 'rest_3',
        title: 'Таймер на нуле! 🔔',
        body: 'Хватит отдыхать, пора прогрессировать. Приступай к следующему сету!',
        tag: 'workout-timer',
        url: '/workout',
      },
    ],

    // Шаги (Steps)
    steps: [
      {
        id: 'steps_1',
        title: 'Как твоя активность за день? 👟',
        body: 'Не забудь обновить или записать шаги в дневник перед сном.',
        tag: 'steps-reminder',
        url: '/activity',
      },
      {
        id: 'steps_2',
        title: 'Цель по шагам близка! 🚶‍♂️',
        body: 'Зафиксируй вечерний результат и посмотри дневной прогресс калорий.',
        tag: 'steps-reminder',
        url: '/activity',
      },
    ],

    // Реактивация (Reactivation)
    reactivation: [
      {
        id: 'reactivation_1',
        title: 'Твой дневник скучает! 🥑',
        body: 'Одно фото еды поможет вернуться в ритм. Твой прогресс ждет тебя!',
        tag: 'reactivation',
        url: '/',
      },
      {
        id: 'reactivation_2',
        title: 'Возвращайся к цели! ✨',
        body: 'Даже один записанный прием пищи вернет тебя на путь к результату.',
        tag: 'reactivation',
        url: '/',
      },
    ],
  };

/**
 * Get random template with rotation memory to prevent immediate duplicates
 */
export function getRandomTemplate(category: NotificationCategory): NotificationTemplate {
  const list = NOTIFICATION_TEMPLATES[category];
  if (!list || list.length === 0) {
    return {
      id: 'default',
      category,
      title: 'Напоминание от трекера',
      body: 'Пора проверить прогресс в приложении!',
    };
  }

  const storageKey = `last_notif_template_${category}`;
  const lastId = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;

  // Filter out last used template if we have more than 1 item
  const eligible = list.length > 1 && lastId ? list.filter((t) => t.id !== lastId) : list;
  const picked = eligible[Math.floor(Math.random() * eligible.length)] || list[0];

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey, picked.id);
    }
  } catch {
    // Ignore localStorage error
  }

  return {
    ...picked,
    category,
  };
}
