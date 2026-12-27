import React, { useRef, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '../lib/supabase';

function readLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  const type = params.get('type');
  if (type !== 'invite' && type !== 'recovery') return null;
  history.replaceState(null, '', location.pathname);
  return { type, token_hash: params.get('token_hash') || '' } as const;
}

export const passwordLink = readLink();

export function PasswordSetup() {
  const session = useRef<SupabaseClient | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    if (password !== form.get('repeat')) return setMessage('Пароли не совпадают.');
    setBusy(true);
    try {
      if (!session.current) {
        if (!passwordLink?.token_hash) throw Error();
        // Keep this one-time flow separate from any existing browser account.
        const { url, key } = getSupabaseConfig();
        const client = createClient(url, key, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
            storageKey: 'fitai-password',
          },
        });
        const { data, error } = await client.auth.verifyOtp(passwordLink);
        if (error || !data.session || !data.user?.email_confirmed_at) throw Error();
        session.current = client;
      }
      const { error } = await session.current.auth.updateUser({ password });
      if (error)
        return setMessage(
          'Не удалось установить пароль. Проверьте требования к паролю или запросите новую ссылку.',
        );
      setDone(true);
      setMessage('Пароль установлен. Войдите с новым паролем.');
      await session.current.auth.signOut({ scope: 'local' });
    } catch {
      setMessage('Проверьте соединение и срок действия ссылки. При необходимости запросите новую.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-slate-950 text-white grid place-items-center p-5">
      <section className="max-w-sm w-full space-y-4 rounded-3xl p-6 bg-slate-900">
        <h1 className="text-xl font-bold">Пароль FitAI</h1>
        {!done && (
          <form onSubmit={submit} className="grid gap-4">
            <label>
              Новый пароль, минимум 10 символов
              <input
                className="w-full p-3 rounded-xl bg-slate-800"
                type="password"
                autoComplete="new-password"
                name="password"
                required
                minLength={10}
              />
            </label>
            <label>
              Повторите пароль
              <input
                className="w-full p-3 rounded-xl bg-slate-800"
                type="password"
                autoComplete="new-password"
                name="repeat"
                required
              />
            </label>
            <button disabled={busy} className="bg-orange-400 rounded-xl p-3 text-slate-950 font-bold">
              Установить пароль
            </button>
          </form>
        )}
        <p role="status">{message}</p>
        <a className="underline" href="/">
          Вернуться в FitAI
        </a>
      </section>
    </main>
  );
}
