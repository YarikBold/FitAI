import { safeLocalStorage } from './storage';
import { muscle, trainingRequest, type GymData, type Draft } from './training';

export type GymLaunch = {
  data: GymData;
  // A resume request must never create a fresh session if the draft has disappeared.
  action: { type: 'resume' } | { type: 'start'; attrs: Pick<Draft, 'title' | 'plan' | 'day' | 'blocks'> };
};
export function draftKey(uid: string) {
  return 'fitai_training_v1_' + uid;
}
export function readGymDraft(uid: string): Draft | null {
  try {
    const item = JSON.parse(safeLocalStorage.getItem(draftKey(uid)) || 'null');
    return item?.id && Array.isArray(item.blocks) ? item : null;
  } catch {
    return null;
  }
}

export async function loadGym(month: string): Promise<GymData> {
  const data = await trainingRequest({ action: 'load', date: month + '-01' });
  if (!Array.isArray(data.exercises) || !Array.isArray(data.sessions) || !Array.isArray(data.plans))
    throw Error();
  return data;
}

export function gymDay(
  data: GymData | undefined,
  date: string,
  selected: string,
  index: number,
  light = false,
) {
  const lib = new Map(data?.exercises.map((e) => [e.id, e]));
  const plan =
    data?.plans.find((p) => p.id === selected) || data?.plans.find((p) => p.active) || data?.plans[0];
  const days = [...new Set(plan?.entries.map((e) => e.day))].sort((a, b) => a - b);
  const dow = new Date(date + 'T12:00:00').getDay() || 7;
  const last = data?.sessions.find((l) => l.plan === plan?.id && l.day);
  const next = days[(days.indexOf(last?.day || 0) + 1) % days.length];
  const current = (days.includes(index) ? index : 0) || days[plan?.schedule?.indexOf(dow) ?? -1] || next;
  const entries =
    plan?.entries
      .filter((r) => r.day === current && lib.has(r.exercise))
      .map((r) => (light ? { ...r, sets: Math.max(1, r.sets - 1) } : r)) || [];
  const focus = [...new Set(entries.map((r) => muscle(lib.get(r.exercise)!)))]
    .slice(0, 2)
    .join(' и ')
    .toLowerCase();
  const title = focus ? focus[0].toUpperCase() + focus.slice(1) : 'Свободная тренировка';
  return { lib, plan, days, current, entries, title };
}
