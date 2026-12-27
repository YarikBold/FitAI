import React from 'react';
import {
  Sparkles,
  User,
  Flame,
  LogOut,
  FileText,
  WifiOff,
  RefreshCw,
  CloudOff,
  TrendingUp,
} from 'lucide-react';
import { useSyncStatus } from '../lib/syncStatus';

interface HeaderProps {
  currentUserEmail?: string | null;
  onLogout?: () => void;
  onOpenProfile: () => void;
  onOpenSupabase: () => void;
  onOpenAiAssistant: (tab?: 'chat' | 'notes') => void;
  onOpenStats: () => void;
  onSyncNow: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUserEmail,
  onLogout,
  onOpenProfile,
  onOpenSupabase,
  onOpenAiAssistant,
  onOpenStats,
  onSyncNow,
}) => {
  const { isOnline, syncState } = useSyncStatus();

  const demo = currentUserEmail === 'demo';
  const offline = !isOnline || syncState === 'offline';
  const failed = !offline && syncState === 'error';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 px-2 py-2">
      <div className="max-w-md mx-auto flex items-center justify-between gap-1">
        <button
          type="button"
          className="flex items-center gap-2 text-left"
          onClick={failed && !demo ? onSyncNow : onOpenSupabase}
          title={failed && !demo ? 'Нажмите для синхронизации' : 'Статус синхронизации'}
        >
          <span className="hidden min-[380px]:flex w-8 h-8 rounded-full bg-gradient-to-tr from-orange-500 to-amber-400 items-center justify-center text-white">
            <Flame className="w-4 h-4 fill-white/20 stroke-[2.5]" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">FitAI</span>
            <span className="flex items-center gap-1 text-[11px] leading-4 font-medium whitespace-nowrap">
              {demo ? (
                'Демо'
              ) : offline ? (
                <span className="text-rose-600 dark:text-rose-400 inline-flex gap-1 items-center">
                  <WifiOff size={12} /> Офлайн
                </span>
              ) : failed ? (
                <span className="text-amber-700 dark:text-amber-400 inline-flex gap-1 items-center">
                  <CloudOff size={12} /> Повторить
                </span>
              ) : syncState === 'syncing' ? (
                <span className="text-sky-700 dark:text-sky-300 inline-flex gap-1 items-center">
                  <RefreshCw size={12} className="animate-spin" /> Проверяем
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400">В облаке</span>
              )}
            </span>
          </span>
        </button>

        {/* Action Buttons */}
        <div className="flex items-center gap-0.5 min-[375px]:gap-1.5 shrink-0">
          {/* Stats Button */}
          <button
            onClick={onOpenStats}
            className="w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
            title="Графики прогресса"
          >
            <TrendingUp className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
          </button>
          {/* AI Button */}
          <button
            id="header-ai-btn"
            onClick={() => onOpenAiAssistant('chat')}
            className="flex items-center justify-center gap-1 w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full text-xs font-semibold shadow-sm transition-all active:scale-95"
            title="ИИ-Тренер"
          >
            <Sparkles className="w-4 h-4 text-yellow-300" />
            <span className="sr-only">ИИ-Тренер</span>
          </button>

          {/* Notes Button */}
          <button
            id="header-notes-btn"
            onClick={() => onOpenAiAssistant('notes')}
            className="w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
            title="Заметки"
          >
            <FileText className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </button>

          {/* Telegram Bot Direct Link */}
          <a
            href="https://t.me/fitai_67Bot"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden min-[460px]:flex w-10 h-10 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-500 dark:text-sky-400 border border-sky-200/80 dark:border-sky-800/80 hover:bg-sky-100 dark:hover:bg-sky-900/50 items-center justify-center transition-all text-xs shrink-0 active:scale-95"
            title="Открыть Telegram Бота @fitai_67Bot"
          >
            ✈️
          </a>

          {/* User Profile Button */}
          <button
            id="header-profile-btn"
            onClick={onOpenProfile}
            className="flex items-center justify-center w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-xs font-medium active:scale-95 shadow-2xs max-w-[110px]"
            title="Профиль и настройки"
          >
            <User className="w-4 h-4 text-orange-500 shrink-0" />
            <span className="sr-only">Профиль и настройки</span>
          </button>

          {/* Logout Button */}
          {onLogout && (
            <button
              id="header-logout-btn"
              onClick={onLogout}
              className="w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center justify-center transition-all text-xs shrink-0"
              title="Выйти из аккаунта"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
