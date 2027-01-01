export const reminderSlots = {
  breakfast: ['Завтрак', '08:30', false],
  food: ['Обед', '14:00', true],
  food2: ['Ужин', '19:00', true],
  water: ['Вода днём', '13:00', true],
  water2: ['Вода вечером', '18:00', true],
  steps: ['Шаги', '21:00', true],
  workout: ['Тренировка', '17:00', false],
  stats: ['Итоги дня', '21:30', false],
  reactivation: ['После двух дней без входа', '12:00', false],
} as const;
export type Slot = keyof typeof reminderSlots;
export const slotKeys = Object.keys(reminderSlots) as Slot[];
export type Plan = { zone: string; times: Record<Slot, string | null>; fast: boolean; rest: boolean };
export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function defaultPlan(): Plan {
  return {
    zone: deviceZone(),
    times: Object.fromEntries(
      slotKeys.map((k) => [k, reminderSlots[k][2] ? reminderSlots[k][1] : null]),
    ) as Plan['times'],
    fast: true,
    rest: true,
  };
}
export function readPlan(value: unknown): Plan | null {
  if (!value || typeof value !== 'object') return null;
  const { zone, times, fast, rest } = value as Plan;
  if (
    typeof zone !== 'string' ||
    zone.length > 72 ||
    !/^([A-Za-z_]+)(\/[A-Za-z0-9_+-]+)*$/.test(zone) ||
    typeof fast !== 'boolean' ||
    typeof rest !== 'boolean' ||
    !times ||
    typeof times !== 'object'
  )
    return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
  } catch {
    return null;
  }
  const clean = {} as Plan['times'];
  for (const key of slotKeys) {
    const time = times[key];
    if (time !== null && (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
    clean[key] = time;
  }
  if ((clean.water && clean.water === clean.water2) || (clean.food && clean.food === clean.food2))
    return null;
  return { zone, times: clean, fast, rest };
}
