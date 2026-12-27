import { useEffect, useState } from 'react';
import { DEFAULT_PROFILE, DEFAULT_FAVORITES, PRECONFIGURED_ACCOUNTS } from './storage';
import type { UserProfile, MealLog, WorkoutLog, WeightLog, FavoriteMeal, NoteItem } from '../types';

export type Diary = {
  profile: UserProfile;
  meals: MealLog[];
  workouts: WorkoutLog[];
  weights: WeightLog[];
  favorites: FavoriteMeal[];
  notes: NoteItem[];
  water: Record<string, number>;
  steps: Record<string, number>;
};
export type Session = { email: string; id: string; version: number; data: Diary; pending: boolean };

function legacyData(email: string): Partial<Diary> | null {
  const prefix = 'calzen_u_' + email.replace(/[^a-z0-9_]/g, '_') + '_';
  const get = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(prefix + key) || 'null');
    } catch {
      return null;
    }
  };
  const profile = get('profile');
  // The old key format collapsed punctuation and non-Latin letters.
  if (profile?.user_id !== email) return null;
  const data: Partial<Diary> = { profile, water: {}, steps: {} };
  for (const key of ['meals', 'workouts', 'weights', 'favorites', 'notes'] as const) {
    const value = get(key);
    if (Array.isArray(value)) data[key] = value;
  }
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const match = /^(steps|water)_(\d{4}-\d{2}-\d{2})$/.exec(key.slice(prefix.length));
    if (match) data[match[1] as 'steps' | 'water'][match[2]] = Number(localStorage.getItem(key)) || 0;
  }
  return data;
}

// The server schema may reorder fields without changing the saved values.
function sameSnapshot(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
    return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([k, v]) => Object.hasOwn(b, k) && sameSnapshot(v, b[k]))
  );
}

export class DraftConflict extends Error {
  constructor(public key: string) {
    super('conflict');
  }
}

export async function openDiary(signal?: AbortSignal): Promise<Session | null> {
  const res = await fetch('/api/sync/get', { signal, cache: 'no-store' });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error();
  const { email, id, version, data } = await res.json();
  const pending = JSON.parse(sessionStorage.getItem('draft:' + id) || 'null');
  if (pending && pending.version === version) return { ...pending, email, id, pending: true };
  if (pending && !sameSnapshot(pending.data, data)) {
    throw new DraftConflict('draft:' + id);
  }
  sessionStorage.removeItem('draft:' + id);
  const preset = PRECONFIGURED_ACCOUNTS.find((a) => a.login === email)?.defaultProfile;
  const local = version === 0 ? legacyData(email) : null;
  const source = data || local || {};
  const profile = {
    ...(preset || { ...DEFAULT_PROFILE, name: email.split('@')[0] }),
    ...source.profile,
    user_id: email,
  };
  profile.id = source.profile?.id || id;
  if (!Array.isArray(profile.workout_plan?.schedule)) profile.workout_plan = DEFAULT_PROFILE.workout_plan;
  if (!profile.macros) profile.macros = DEFAULT_PROFILE.macros;
  return {
    email,
    id,
    version,
    pending: !data && !!local,
    data: {
      profile,
      meals: source.meals ?? [],
      workouts: source.workouts ?? [],
      weights: source.weights ?? [],
      favorites: source.favorites ?? DEFAULT_FAVORITES,
      notes: source.notes ?? local?.notes ?? [],
      water: source.water ?? {},
      steps: source.steps ?? {},
    },
  };
}

export function useSync(session: Session, data: Diary) {
  const [status, setStatus] = useState('');
  const [sync] = useState(() => ({
    version: session.version,
    saved: session.pending ? null : JSON.stringify(data),
    busy: false,
    latest: data,
  }));
  const key = 'draft:' + session.id;
  const flush = async () => {
    const s = sync;
    if (s.busy || JSON.stringify(s.latest) === s.saved) return;
    s.busy = true;
    setStatus('Сохраняем…');
    try {
      while (true) {
        const snapshot = JSON.stringify(s.latest);
        if (snapshot === s.saved) break;
        const response = await fetch('/api/sync/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: session.id, version: s.version, data: s.latest }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error((await response.json()).error);
        s.version = (await response.json()).version;
        s.saved = snapshot;
        if (snapshot !== JSON.stringify(s.latest)) {
          try {
            sessionStorage.setItem(key, JSON.stringify({ version: s.version, data: s.latest }));
          } catch {}
        }
      }
      sessionStorage.removeItem(key);
      setStatus('');
    } catch (error) {
      setStatus('Не сохранено. ' + (error instanceof Error ? error.message : 'Проверьте соединение.'));
    } finally {
      s.busy = false;
    }
  };
  useEffect(() => {
    const s = sync;
    s.latest = data;
    if (!s.busy && JSON.stringify(data) === s.saved) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ version: s.version, data }));
    } catch {}
    void flush();
  }, [data]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (sync.busy || JSON.stringify(sync.latest) !== sync.saved) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('online', flush);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('online', flush);
    };
  }, []);
  return { status, flush };
}

export function downloadJson(data: unknown) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = 'fitai-backup.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
