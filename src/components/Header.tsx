import React from 'react';
import { Sparkles, User, Database, Smartphone, Flame, LogOut, FileText } from 'lucide-react';
import { getSupabaseConfig } from '../lib/supabase';

interface HeaderProps {
  currentUserEmail?: string | null;
  onLogout?: () => void;
  onOpenProfile: () => void;
  onOpenSupabase: () => void;
  onOpenAiAssistant: (tab?: 'chat' | 'notes') => void;
  isTelegramFrame: boolean;
  onToggleTelegramFrame: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUserEmail,
  onLogout,
  onOpenProfile,
  onOpenSupabase,
  onOpenAiAssistant,
  isTelegramFrame,
  onToggleTelegramFrame
}) => {
  const { url } = getSupabaseConfig();
  const isSupabaseConnected = Boolean(url);

  const shortUser = currentUserEmail ? currentUserEmail.split('@')[0] : null;

  return (
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 py-3 transition-all">
      <div className="max-w-md mx-auto flex items-center justify-between">
        {/* Logo & Brand */}
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-orange-500 via-amber-500 to-yellow-400 flex items-center justify-center text-white shadow-md shadow-orange-500/20">
            <Flame className="w-5 h-5 fill-white/20 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-none">CalZen</h1>
              <span className="bg-orange-50 text-orange-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-orange-200">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Умный трекер калорий</p>
          </div>
        </div>

        {/* Actions & Status */}
        <div className="flex items-center gap-1.5">
          {/* AI Coach Button */}
          <button
            onClick={() => onOpenAiAssistant('chat')}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full text-xs font-semibold shadow-sm transition-transform active:scale-95"
            title="ИИ-Тренер"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-pulse" />
            <span className="hidden sm:inline">ИИ</span>
          </button>

          {/* Notes Button */}
          <button
            onClick={() => onOpenAiAssistant('notes')}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-full text-xs font-semibold transition-all active:scale-95"
            title="Заметки"
          >
            <FileText className="w-3.5 h-3.5 text-amber-600" />
            <span className="hidden sm:inline">Заметки</span>
          </button>

          {/* Profile Button */}
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-1 px-2 py-1 bg-slate-100 border border-slate-200 rounded-full text-slate-700 hover:bg-slate-200 transition-colors text-xs font-medium"
            title="Профиль и цели"
          >
            <User className="w-3.5 h-3.5 text-slate-600" />
            {shortUser && <span className="max-w-[70px] truncate font-semibold text-[11px]">{shortUser}</span>}
          </button>

          {/* Logout Button */}
          {onLogout && (
            <button
              onClick={onLogout}
              className="p-1.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-all text-xs"
              title="Выйти из аккаунта"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
