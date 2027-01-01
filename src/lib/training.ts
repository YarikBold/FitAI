import { apiFetch } from './supabase';

export type Lift = { exercise: string; weight: number; reps: number; rir: number | null };
export type Exercise = {
  id: string;
  name: string;
  group: string;
  equipment: string;
  assisted: boolean;
  timed: boolean;
  last?: Omit<Lift, 'exercise'>;
};
export type Entry = {
  weight?: number | null;
  exercise: string;
  day: number;
  sets: number;
  target: string;
  rest: number;
  rir?: string;
  hint?: string;
  optional?: boolean;
};
export type Plan = {
  revision?: number;
  id: string;
  name: string;
  active: boolean;
  schedule: number[];
  entries: Entry[];
};
export type Session = {
  id: string;
  date: string;
  title: string;
  minutes: number;
  notes: string;
  cardio: boolean;
  distance: number;
  plan?: string;
  day?: number;
  sets: Lift[];
};
export type GymData = {
  plans: Plan[];
  exercises: Exercise[];
  sessions: Session[];
  goals: { title: string; current: number; target: number; unit: string }[];
  records: { exercise: string; weight: number; reps: number; date: string }[];
  bench?: {
    base: number;
    exercise: string;
    days: {
      date: string;
      title: string;
      weight: number;
      sets: number;
      reps: number;
      amrap: boolean;
      logged: boolean;
    }[];
  };
};
export type Row = { weight: string; reps: string; rir: string; done: boolean };
export type Block = { exercise: string; rows: Row[]; rest: number; hint?: string; target?: string };
export type Draft = {
  id: string;
  date: string;
  title: string;
  started: number;
  minutes: string;
  restUntil: number;
  notes: string;
  cardio: boolean;
  distance: string;
  plan?: string;
  day?: number;
  bench?: boolean;
  blocks: Block[];
  pending?: Session & { bench?: boolean };
};
export const fmt = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
export const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : NaN);
export const shortDate = (s: string) =>
  new Date(s.slice(0, 10) + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
export const clock = (secs: number) =>
  [Math.floor(secs / 60), secs % 60].map((n) => String(n).padStart(2, '0')).join(':');
export const groups: Record<string, string> = {
  chest: 'Грудь',
  arms: 'Руки',
  back: 'Спина',
  biceps: 'Бицепс',
  triceps: 'Трицепс',
  shoulders: 'Плечи',
  delts: 'Плечи',
  legs: 'Ноги',
  quads: 'Квадрицепс',
  quadriceps: 'Квадрицепс',
  hamstrings: 'Бицепс бедра',
  glutes: 'Ягодицы',
  abs: 'Пресс',
  core: 'Кор',
  calves: 'Икры',
  forearms: 'Предплечья',
  cardio: 'Кардио',
  lats: 'Широчайшие',
  traps: 'Трапеция',
  lower_back: 'Поясница',
  rear_delts: 'Задняя дельта',
  side_delts: 'Средняя дельта',
};
export const muscle = (e: Exercise) => groups[e.group] || e.group || 'Другое';
export const describe = (e: Exercise | undefined, s: Pick<Lift, 'weight' | 'reps'>) =>
  e?.timed
    ? fmt(s.reps) + ' с'
    : (e?.assisted ? 'Помощь ' : '') + (s.weight ? fmt(s.weight) + ' кг × ' + s.reps : s.reps + ' повт.');
export function volume(sets: Lift[], lib: Map<string, Exercise>) {
  return sets.reduce((total, s) => {
    const e = lib.get(s.exercise);
    return total + (!e || e.timed || e.assisted ? 0 : s.weight * s.reps);
  }, 0);
}
export function rank(e: Exercise, s: Pick<Lift, 'weight' | 'reps'>) {
  return e.timed ? s.reps : e.assisted ? -s.weight : s.weight;
}
export function personal(e: Exercise, data: GymData) {
  const candidates = [
    ...data.sessions.flatMap((l) =>
      l.sets.filter((s) => s.exercise === e.id).map((s) => ({ ...s, date: l.date })),
    ),
    ...data.records.filter((s) => s.exercise === e.id && !e.timed),
  ].filter((s) => s.reps > 0 && Number.isFinite(s.weight));
  return candidates.sort((a, b) => rank(e, b) - rank(e, a) || b.reps - a.reps)[0];
}
export function makeBlock(e: Exercise, entry?: Entry, repeat?: Lift[]): Block {
  const target = entry?.target || '';
  const high = Number(target.match(/\d+/g)?.at(-1) || 0);
  const reps = Number(target.match(/\d+/)?.[0] || (e.timed ? 30 : 8)) * (target.includes('мин') ? 60 : 1);
  return {
    exercise: e.id,
    rest: entry?.rest ?? 90,
    hint: entry?.hint,
    target,
    rows: Array.from({ length: repeat?.length || entry?.sets || 3 }, (_, i) => {
      const s = repeat?.[i] || e.last;
      return {
        weight: String(e.timed ? 0 : (entry?.weight ?? s?.weight ?? 0)),
        reps: String(
          (entry && !e.timed && s && s.reps >= reps && s.reps <= high
            ? s.reps
            : entry || (e.timed && !repeat)
              ? reps
              : s?.reps) || reps,
        ),
        rir: String(s?.rir ?? ''),
        done: false,
      };
    }),
  };
}
export function completed(d: Draft, lib: Map<string, Exercise>) {
  const sets: Lift[] = [];
  for (const b of d.blocks)
    for (const r of b.rows) {
      if (!r.done) continue;
      const weight = num(r.weight),
        reps = num(r.reps),
        rir = r.rir.trim() ? num(r.rir) : null;
      const e = lib.get(b.exercise);
      if (
        !e ||
        !(weight >= 0 && weight <= 2000) ||
        !(Number.isInteger(reps) && reps >= 1 && reps <= (e.timed ? 86400 : 9999)) ||
        (rir !== null && !(rir >= 0 && rir <= 10))
      )
        return null;
      sets.push({ exercise: b.exercise, weight, reps, rir });
    }
  return sets;
}
export function chartSeries(data: GymData, e: Exercise, metric: string, days: number, date: string) {
  const points = new Map<string, number>();
  const since = Date.parse(date) - (days - 1) * 86400000;
  for (const session of data.sessions) {
    if (session.date > date || (days && Date.parse(session.date) < since)) continue;
    const sets = session.sets.filter((s) => s.exercise === e.id && s.reps > 0);
    if (!sets.length) continue;
    const prev = points.get(session.date);
    const v =
      metric === 'Объём'
        ? (prev || 0) + sets.reduce((n, s) => n + s.weight * s.reps, 0)
        : metric === 'Вес' && e.assisted
          ? Math.min(prev ?? Infinity, ...sets.map((s) => s.weight))
          : Math.max(
              prev || 0,
              ...sets.map((s) =>
                metric === 'Вес' ? s.weight : metric === '1ПМ' ? s.weight * (1 + s.reps / 30) : s.reps,
              ),
            );
    points.set(session.date, v);
  }
  return [...points]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value: Math.round(value * 100) / 100 }));
}
export async function trainingRequest(input: object) {
  const response = await apiFetch('/api/antigravity/training', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(34000),
  });
  if (!response.ok) throw Object.assign(Error(), { status: response.status });
  return response.json();
}
