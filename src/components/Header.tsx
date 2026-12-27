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
import { getSupabaseConfig } from '../lib/supabase';
import { useSyncStatus } from '../lib/syncStatus';
import { pushLocalDataToCloud, fetchAndApplyCloudData } from '../lib/storage';

interface HeaderProps {
  currentUserEmail?: string | null;
  onLogout?: () => void;
  onOpenProfile: () => void;
  onOpenSupabase: () => void;
  onOpenAiAssistant: (tab?: 'chat' | 'notes') => void;
  onOpenStats: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUserEmail,
  onLogout,
  onOpenProfile,
  onOpenSupabase,
  onOpenAiAssistant,
  onOpenStats,
}) => {
  const { url } = getSupabaseConfig();
  const { isOnline, syncState } = useSyncStatus();

  const shortUser = currentUserEmail ? currentUserEmail.split('@')[0] : null;

  const handleManualSync = async () => {
    if (currentUserEmail) {
      await fetchAndApplyCloudData(currentUserEmail);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800/80 px-3.5 py-2.5 transition-all">
      <div className="max-w-md mx-auto flex items-center justify-between gap-2">
        {/* Brand & Status */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-500 via-amber-500 to-yellow-400 flex items-center justify-center text-white shadow-md shadow-orange-500/25 shrink-0">
            <Flame className="w-4 h-4 fill-white/20 stroke-[2.5]" />
          </div>

          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-1.5 leading-none">
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                FitAI
              </h1>

              {/* Status Indicator: Offline / Syncing / Warning */}
              {currentUserEmail === 'demo' ? (
                <span className="text-xs">Демо</span>
              ) : !isOnline || syncState === 'offline' ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-50 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/80 animate-pulse shrink-0"
                  title="Офлайн режим. Данные сохраняются локально."
                >
                  <WifiOff className="w-2.5 h-2.5" />
                  <span>Офлайн</span>
                </span>
              ) : syncState === 'syncing' ? (
                <button
                  type="button"
                  onClick={handleManualSync}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60 shrink-0"
                  title="Синхронизация..."
                >
                  <RefreshCw className="w-2.5 h-2.5 animate-spin text-sky-500" />
                  <span>Синхронизация</span>
                </button>
              ) : syncState === 'error' ? (
                <button
                  type="button"
                  onClick={handleManualSync}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shrink-0"
                  title="Нажмите для синхронизации"
                >
                  <CloudOff className="w-2.5 h-2.5 text-amber-500" />
                </button>
              ) : null}
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5">
              Умный трекер калорий
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Stats Button */}
          <button
            onClick={onOpenStats}
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
            title="Графики прогресса"
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          </button>
          {/* AI Button */}
          <button
            id="header-ai-btn"
            onClick={() => onOpenAiAssistant('chat')}
            className="flex items-center justify-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full text-xs font-semibold shadow-sm transition-all active:scale-95"
            title="ИИ-Тренер"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span className="text-xs">ИИ</span>
          </button>

          {/* Notes Button */}
          <button
            id="header-notes-btn"
            onClick={() => onOpenAiAssistant('notes')}
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center transition-all active:scale-95 shadow-2xs"
            title="Заметки"
          >
            <FileText className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
          </button>

          {/* Telegram Bot Direct Link */}
          <a
            href="https://t.me/fitai_67Bot"
            target="_blank"
            rel="noopener noreferrer"
            className="w-7 h-7 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-500 dark:text-sky-400 border border-sky-200/80 dark:border-sky-800/80 hover:bg-sky-100 dark:hover:bg-sky-900/50 flex items-center justify-center transition-all text-xs shrink-0 active:scale-95"
            title="Открыть Telegram Бота @fitai_67Bot"
          >
            ✈️
          </a>

          {/* User Profile Button */}
          <button
            id="header-profile-btn"
            onClick={onOpenProfile}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all text-xs font-medium active:scale-95 shadow-2xs max-w-[110px]"
            title="Профиль и настройки"
          >
            <User className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className="truncate">{shortUser || 'Профиль'}</span>
          </button>

          {/* Logout Button */}
          {onLogout && (
            <button
              id="header-logout-btn"
              onClick={onLogout}
              className="w-7 h-7 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center justify-center transition-all text-xs shrink-0"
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
