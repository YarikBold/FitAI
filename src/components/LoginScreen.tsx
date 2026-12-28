import React, { useState } from 'react';
import { BrandFlame } from './BrandFlame';
import {
  LoaderCircle,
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
    <div className="fit-login fixed inset-0 flex overflow-y-auto p-4">
      <div className="w-full max-w-sm m-auto rounded-[28px] p-6 text-white bg-[#173b32]">
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-3xl tracking-tight font-bold">
            <BrandFlame />
            FitAI
          </h1>
          <p className="text-sm text-[#c2e0d4] mt-2">Дневник питания и тренировок</p>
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
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Электронная почта</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#b2cec3]" />
                <input
                  type="email"
                  autoComplete="email"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Почта аккаунта CalZen"
                  required
                  className="w-full bg-[#244b40] border border-[#42675b] focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white placeholder-[#b2cec3] pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Пароль</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#b2cec3]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full bg-[#244b40] border border-[#42675b] focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white placeholder-[#b2cec3] pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#b2cec3] hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 bg-[#ff915d] text-[#281c13] font-bold text-sm rounded-2xl flex items-center justify-center gap-2 active:scale-98 transition-all disabled:opacity-50"
            >
              {isLoading ? (
                <LoaderCircle className="animate-spin" size={18} aria-label="Вход…" />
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
          <p className="text-[11px] text-[#b2cec3] flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {configured ? 'Вход через аккаунт CalZen' : 'Демо сохраняет записи только в этом браузере'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
