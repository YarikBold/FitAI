import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
export function getSupabaseConfig() {
  return {
    url: import.meta.env?.VITE_SUPABASE_URL || '',
    key: import.meta.env?.VITE_SUPABASE_ANON_KEY || '',
  };
}
export function initSupabase() {
  const { url, key } = getSupabaseConfig();
  if (!url || !key || key.startsWith('sb_secret_')) return null;
  try {
    return (client ??= createClient(url, key, { auth: { detectSessionInUrl: false } }));
  } catch {
    return null;
  }
}
export async function apiFetch(path: string, options: RequestInit = {}) {
  if (!path.startsWith('/api/')) throw Error('Недопустимый адрес');
  if (typeof options.body === 'string' && new Blob([options.body]).size > 4_000_000)
    throw Error('Запрос слишком большой. Попробуйте выбрать меньше снимков.');
  const session = (await initSupabase()?.auth.getSession())?.data.session;
  if (!session) throw Error('Войдите в FitAI заново.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer ' + session.access_token);
  return fetch(path, { ...options, headers, redirect: 'error' });
}
