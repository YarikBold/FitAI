import React, { useState } from 'react';
import { Flame, Lock, Mail, Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react';


interface LoginScreenProps {
  onLoginSuccess: (email: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [register,setRegister] = useState(false);
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!login.trim()) {
      setError('Пожалуйста, введите логин (e-mail)');
      return;
    }
    if (!password) {
      setError('Пожалуйста, введите пароль');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({email:login,password,register,remember:rememberMe})
      });
      const result = await res.json();
      if (!res.ok) setError(result.error);
      else onLoginSuccess(result.email);
    } catch {
      setError('Сервер FitAI недоступен. Повторите вход.');
    } finally { setIsLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 overflow-x-hidden flex items-center justify-center p-4 overflow-y-auto">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-orange-500/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-amber-500/15 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative w-full max-w-md bg-slate-900/90 border border-slate-800 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl text-white my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header Branding */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-orange-500 via-amber-500 to-yellow-400 flex items-center justify-center text-white mx-auto shadow-xl shadow-orange-500/25 mb-3">
            <Flame className="w-9 h-9 fill-white/20 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-400">
            FitAI
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            {register ? 'Новый профиль · пароль от 8 символов' : 'Войдите в личный дневник'}
          </p>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="mb-4 p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Логин / E-mail
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text" autoComplete="username"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="ваш_email@example.com"
                className="w-full bg-slate-800/80 border border-slate-700 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white placeholder-slate-500 pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Пароль
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={register ? 'new-password' : 'current-password'} value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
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

          {/* Remember Me Checkbox */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-orange-500 focus:ring-orange-500 focus:ring-offset-slate-900 cursor-pointer accent-orange-500"
              />
              <span className="text-xs text-slate-300 font-medium">Запомнить меня на этом устройстве</span>
            </label>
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
                <span>{register ? 'Создать профиль' : 'Войти в аккаунт'}</span>
              </>
            )}
          </button>
        </form>

        {/* Footer info */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
          <button type="button" className="text-sm text-amber-300" onClick={()=>{setRegister(!register);setError(null);}}>
            {register ? 'Уже есть профиль? Войти' : 'Создать новый профиль'}
          </button>
        </div>
      </div>
    </div>
  );
};
