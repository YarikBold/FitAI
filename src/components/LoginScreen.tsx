import React, { useState } from 'react';
import {
  Flame,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogIn,
  CheckCircle2,
  AlertCircle,
  User,
  ShieldCheck,
} from 'lucide-react';

import { initSupabase, getSupabaseConfig } from '../lib/supabase';

interface LoginScreenProps {
  onDemo: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onDemo }) => {
  const { url, key } = getSupabaseConfig();
  const configured = !!(url && key);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [notice, setNotice] = useState('');
  const recover = async () => {
    const email = login.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) return setError('Введите почту для восстановления.');
    setIsLoading(true);
    setError(null);
    setNotice('');
    try {
      const result = await initSupabase()?.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + '/',
      });
      if (!result || result.error) throw Error();
      setNotice('Если аккаунт существует, проверьте почту и откройте ссылку из письма.');
    } catch {
      setError('Не удалось запросить письмо. Повторите позже.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanLogin = login.trim().toLowerCase();
    const cleanPass = password;

    if (!cleanLogin) {
      setError('Пожалуйста, введите логин (e-mail)');
      return;
    }
    if (!cleanPass) {
      setError('Пожалуйста, введите пароль');
      return;
    }

    const sb = initSupabase();
    if (!sb) return setError('Не настроено подключение к CalZen.');
    setIsLoading(true);
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: cleanLogin, password: cleanPass });
      if (error || !data.session || !data.user?.email_confirmed_at)
        return setError('Не удалось войти. Проверьте почту и пароль.');
    } catch {
      setError('Не удалось связаться с CalZen.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-4 overflow-y-auto">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-orange-500/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-amber-500/15 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative w-full max-w-md bg-slate-900/95 border border-slate-800 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl text-white my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header Branding */}
        <div className="text-center mb-5">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-orange-500 via-amber-500 to-yellow-400 flex items-center justify-center text-white mx-auto shadow-xl shadow-orange-500/25 mb-3">
            <Flame className="w-9 h-9 fill-white/20 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-400">
            FitAI App
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            {configured ? 'Войдите с почтой и паролем CalZen' : 'Дневник питания и тренировок'}
          </p>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mb-4 p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="leading-tight">{error}</span>
          </div>
        )}

        {/* Login Form */}
        {configured && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Логин / E-mail</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Почта аккаунта CalZen"
                  required
                  className="w-full bg-slate-800/80 border border-slate-700 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white placeholder-slate-500 pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Пароль</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full bg-slate-800/80 border border-slate-700 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white placeholder-slate-500 pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-600 hover:to-amber-600 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 active:scale-98 transition-all disabled:opacity-50"
            >
              {isLoading ? (
                <span className="animate-spin text-sm">⏳</span>
              ) : (
                <>
                  <LogIn className="w-4 h-4 stroke-[2.5]" />
                  <span>Войти в аккаунт</span>
                </>
              )}
            </button>
            <button type="button" className="text-orange-300 text-sm" disabled={isLoading} onClick={recover}>
              Забыли пароль?
            </button>
            {notice && (
              <p role="status" className="text-sm">
                {notice}
              </p>
            )}
          </form>
        )}

        <button
          type="button"
          className={
            configured
              ? 'mt-4 w-full rounded-xl border border-slate-600 px-4 py-3 text-sm text-slate-100 hover:bg-slate-800'
              : 'w-full rounded-xl bg-orange-500 py-3 font-semibold text-slate-950 hover:bg-orange-400'
          }
          onClick={onDemo}
        >
          Открыть демо без входа
        </button>
        <div className="mt-5 pt-3 border-t border-slate-800/80 text-center space-y-1">
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {configured ? 'Вход через Supabase Auth' : 'Демо сохраняет записи только в этом браузере'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
