import { UserProfile, DailyWorkout, WorkoutPlan, ExerciseItem } from '../types';

export const DAYS_OF_WEEK = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
];

export function getDayNameFromDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  const dayIndex = date.getDay(); // 0 = Sun, 1 = Mon, ...
  const russianDays = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  return russianDays[dayIndex];
}

export function getDateForDayName(currentDateStr: string, targetDayName: string): string {
  const date = new Date(currentDateStr + 'T00:00:00');
  const currentDayIndex = (date.getDay() + 6) % 7; // 0 = Mon, 1 = Tue, ..., 6 = Sun
  const russianDays = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const targetDayIndex = russianDays.indexOf(targetDayName.toLowerCase());
  if (targetDayIndex === -1) return currentDateStr;

  const diffDays = targetDayIndex - currentDayIndex;
  const targetDate = new Date(date);
  targetDate.setDate(targetDate.getDate() + diffDays);

  const year = targetDate.getFullYear();
  const month = String(targetDate.getMonth() + 1).padStart(2, '0');
  const day = String(targetDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateScheduleForProfile(profile: UserProfile): WorkoutPlan {
  const { activity_level, goal, weight_kg } = profile;

  let weekly_frequency = 3;
  let focus = 'Поддержание формы и активности';

  if (activity_level === 'sedentary') {
    weekly_frequency = 3;
    focus = 'Легкая активность и разминка для сидячего образа';
  } else if (activity_level === 'light') {
    weekly_frequency = 3;
    focus = 'Тонус мышц и мягкое кардио';
  } else if (activity_level === 'moderate') {
    weekly_frequency = 4;
    focus =
      goal === 'lose'
        ? 'Жиросжигание и рельеф'
        : goal === 'gain'
          ? 'Силовой прогресс'
          : 'Форма и выносливость';
  } else {
    weekly_frequency = 5;
    focus = 'Интенсивный тренинг и выносливость';
  }

  const schedule: DailyWorkout[] = DAYS_OF_WEEK.map((dayName, index) => {
    if (activity_level === 'sedentary') {
      if (index === 0) {
        // Mon
        return {
          day: dayName,
          workout_name: 'Легкая зарядка и осанка',
          type: 'flexibility',
          estimated_calories_burn: 90,
          exercises: [
            { name: 'Разминка шеи и плечевого пояса', sets: 2, reps: '10 вращений' },
            { name: '«Кошка-корова» для гибкости позвоночника', sets: 3, reps: '12 повторений' },
            { name: 'Растяжка грудных мышц у стены', sets: 2, reps: '30 сек' },
            { name: 'Планка на локтях', sets: 3, reps: '30 сек' },
          ],
        };
      } else if (index === 2) {
        // Wed
        return {
          day: dayName,
          workout_name: 'Домашний фитнес и укрепление КОР',
          type: 'strength',
          estimated_calories_burn: 120,
          exercises: [
            { name: 'Приседания на стул без веса', sets: 3, reps: '12 повторений' },
            { name: 'Отжимания от стены или стола', sets: 3, reps: '10 повторений' },
            { name: 'Ягодичный мостик на коврике', sets: 3, reps: '15 повторений' },
            { name: 'Скручивания на пресс', sets: 3, reps: '12 повторений' },
          ],
        };
      } else if (index === 4) {
        // Fri
        return {
          day: dayName,
          workout_name: 'Офисный фитнес и разгрузка спины',
          type: 'flexibility',
          estimated_calories_burn: 100,
          exercises: [
            { name: 'Наклоны и повороты корпуса', sets: 3, reps: '10 в сторону' },
            { name: 'Растяжка бицепса бедра сидя', sets: 2, reps: '40 сек' },
            { name: 'Подъем на носки стоя', sets: 3, reps: '20 повторений' },
            { name: 'Глубокое дыхание и заминка', sets: 1, reps: '3 мин' },
          ],
        };
      } else if (index === 5) {
        // Sat
        return {
          day: dayName,
          workout_name: 'Бодрая пешая прогулка в парке',
          type: 'cardio',
          estimated_calories_burn: 140,
          exercises: [
            { name: 'Ходьба в среднем темпе', sets: 1, reps: '25 минут' },
            { name: 'Суставная разминка стоп и коленей', sets: 1, reps: '5 минут' },
          ],
        };
      } else {
        // Rest days
        return {
          day: dayName,
          workout_name: 'Выходной / Микро-разминка 10 мин',
          type: 'rest',
          estimated_calories_burn: 40,
          exercises: [{ name: 'Мягкая растяжка спины и шеи после работы', sets: 1, reps: '10 минут' }],
        };
      }
    } else if (activity_level === 'light') {
      if (index === 0) {
        return {
          day: dayName,
          workout_name: 'Фуллбоди разминка и легкая сила',
          type: 'strength',
          estimated_calories_burn: 200,
          exercises: [
            { name: 'Приседания с собственным весом', sets: 3, reps: '15' },
            { name: 'Отжимания с колен', sets: 3, reps: '12' },
            { name: 'Тяга резиновой ленты / гантелей', sets: 3, reps: '15' },
            { name: 'Планка', sets: 3, reps: '40 сек' },
          ],
        };
      } else if (index === 2) {
        return {
          day: dayName,
          workout_name: 'Интервальная ходьба / Легкое кардио',
          type: 'cardio',
          estimated_calories_burn: 220,
          exercises: [
            { name: 'Быстрая ходьба или легкий бег', sets: 1, reps: '30 минут' },
            { name: 'Растяжка мышц ног', sets: 1, reps: '10 минут' },
          ],
        };
      } else if (index === 4) {
        return {
          day: dayName,
          workout_name: 'Укрепление корпуса и пресса',
          type: 'strength',
          estimated_calories_burn: 180,
          exercises: [
            { name: 'Выпады назад', sets: 3, reps: '12 на ногу' },
            { name: 'Ягодичный мостик', sets: 3, reps: '15' },
            { name: 'Боковая планка', sets: 2, reps: '30 сек на сторону' },
          ],
        };
      } else {
        return {
          day: dayName,
          workout_name: 'Выходной / Восстановление',
          type: 'rest',
          estimated_calories_burn: 0,
          exercises: [{ name: 'Легкая прогулка или полноценный отдых', sets: 1, reps: '15 мин' }],
        };
      }
    } else {
      // Moderate / High / Extreme
      if (index === 0) {
        return {
          day: dayName,
          workout_name: 'Силовая фуллбоди (Ноги + Спина + Грудь)',
          type: 'strength',
          estimated_calories_burn: 380,
          exercises: [
            {
              name: 'Приседания со штангой / гантелями',
              sets: 4,
              reps: '10-12',
              weight_kg: Math.round(weight_kg * 0.5),
            },
            { name: 'Жим гантелей лежа', sets: 4, reps: '10-12', weight_kg: Math.round(weight_kg * 0.3) },
            { name: 'Тяга верхнего блока к груди', sets: 4, reps: '12' },
            { name: 'Планка с акцентом на КОР', sets: 3, reps: '60 сек' },
          ],
        };
      } else if (index === 1) {
        return {
          day: dayName,
          workout_name: 'Выходной / Активное восстановление',
          type: 'rest',
          estimated_calories_burn: 100,
          exercises: [{ name: 'Прогулка 5000+ шагов и заминка', sets: 1, reps: '30 мин' }],
        };
      } else if (index === 2) {
        return {
          day: dayName,
          workout_name: 'Интервальное жиросжигающее кардио (HIIT)',
          type: 'hiit',
          estimated_calories_burn: 340,
          exercises: [
            { name: 'Бёрпи (Burpees)', sets: 4, reps: '45 сек' },
            { name: 'Скалолаз (Mountain Climbers)', sets: 4, reps: '45 сек' },
            { name: 'Прыжки Запрыгивания / Jumping Jacks', sets: 4, reps: '60 сек' },
            { name: 'Растяжка и заминка', sets: 1, reps: '10 мин' },
          ],
        };
      } else if (index === 3) {
        return {
          day: dayName,
          workout_name: 'Выходной / Мягкий стретчинг',
          type: 'rest',
          estimated_calories_burn: 60,
          exercises: [{ name: 'МФР ролл / растяжка всех групп мышц', sets: 1, reps: '20 мин' }],
        };
      } else if (index === 4) {
        return {
          day: dayName,
          workout_name: 'Силовая тройка: Плечи, Руки, Пресс',
          type: 'strength',
          estimated_calories_burn: 350,
          exercises: [
            { name: 'Жим гантелей стоя', sets: 3, reps: '12' },
            { name: 'Сгибания на бицепс + Отжимания', sets: 3, reps: '15' },
            { name: 'Подъем ног в висе / на коврике', sets: 4, reps: '15' },
          ],
        };
      } else if (index === 5) {
        return {
          day: dayName,
          workout_name: 'Функциональный фитнес / Бег',
          type: 'cardio',
          estimated_calories_burn: 400,
          exercises: [
            { name: 'Забег в парке / Эллипс', sets: 1, reps: '35 мин' },
            { name: 'Заминка и гиперэкстензия', sets: 3, reps: '15' },
          ],
        };
      } else {
        return {
          day: dayName,
          workout_name: 'Выходной / Полное восстановление',
          type: 'rest',
          estimated_calories_burn: 0,
          exercises: [{ name: 'Сауна, массаж или прогулка на свежем воздухе', sets: 1, reps: '1 час' }],
        };
      }
    }
  });

  return {
    weekly_frequency,
    focus,
    schedule,
  };
}

export function adaptWorkoutForVenue(workout: DailyWorkout, venue: 'home' | 'outdoor' | 'gym'): DailyWorkout {
  if (workout.type === 'rest') {
    return { ...workout, venue };
  }

  let exercises: ExerciseItem[] = [];
  let nameSuffix = '';

  if (venue === 'home') {
    nameSuffix = ' (Дома)';
    exercises = [
      { name: 'Приседания с собственным весом / фитнес-резиной', sets: 4, reps: '15-20' },
      { name: 'Отжимания от пола / с колен', sets: 4, reps: '12-15' },
      { name: 'Ягодичный мостик и выпады назад', sets: 3, reps: '15 на ногу' },
      { name: 'Скручивания на пресс и планка на коврике', sets: 3, reps: '45 сек' },
    ];
  } else if (venue === 'outdoor') {
    nameSuffix = ' (На улице)';
    exercises = [
      { name: 'Легкий бег или бодрая интервальная ходьба', sets: 1, reps: '20 мин' },
      { name: 'Подтягивания на турнике / брусьях', sets: 3, reps: '8-12' },
      { name: 'Запрыгивания на скамью / выпады в парке', sets: 3, reps: '15' },
      { name: 'Отжимания от скамьи / турника', sets: 3, reps: '12-15' },
    ];
  } else {
    nameSuffix = ' (В зале)';
    exercises = [
      { name: 'Приседания со штангой / Жим ногами в тренажере', sets: 4, reps: '10-12' },
      { name: 'Жим гантелей / штанги лежа', sets: 4, reps: '10-12' },
      { name: 'Тяга верхнего блока к груди', sets: 4, reps: '12' },
      { name: 'Сгибания на бицепс и разгибания на трицепс в кроссовере', sets: 3, reps: '12-15' },
    ];
  }

  const baseTitle = workout.workout_name.replace(/\s*\((Дома|На улице|В зале)\)/gi, '').trim();

  return {
    ...workout,
    venue,
    workout_name: `${baseTitle}${nameSuffix}`,
    exercises,
  };
}
