import { Moon, Sun, FileText, LogOut } from 'lucide-react';
import { BrandFlame } from './BrandFlame';
import { useSyncStatus } from '../lib/syncStatus';
interface HeaderProps {
  currentUserEmail?: string | null;
  name?: string;
  onLogout: () => void;
  onOpenProfile: () => void;
  onOpenSupabase: () => void;
  onSyncNow: () => void;
  onNotes: () => void;
  onTheme: () => void;
  dark: boolean;
}
export function Header({
  currentUserEmail,
  name,
  onLogout,
  onOpenProfile,
  onOpenSupabase,
  onSyncNow,
  onNotes,
  onTheme,
  dark,
}: HeaderProps) {
  const { isOnline, syncState } = useSyncStatus();
  const demo = currentUserEmail === 'demo',
    offline = !isOnline || syncState === 'offline',
    failed = !demo && !offline && syncState === 'error';
  return (
    <header className="fit-head">
      <button
        className="fit-brand"
        title={failed ? 'Нажмите для синхронизации' : 'Статус синхронизации'}
        onClick={failed ? onSyncNow : onOpenSupabase}
      >
        <BrandFlame />
        FitAI
        <small className={failed || offline ? 'warn' : ''}>
          {demo
            ? 'Демо'
            : offline
              ? 'Офлайн'
              : failed
                ? 'Повторить'
                : syncState === 'syncing'
                  ? 'Проверяем'
                  : 'В облаке'}
        </small>
      </button>
      <div>
        <button title={dark ? 'Светлая тема' : 'Тёмная тема'} onClick={onTheme}>
          {dark ? <Sun /> : <Moon />}
        </button>
        <button onClick={onNotes} title="Заметки">
          <FileText />
        </button>
        <button title="Профиль и настройки" onClick={onOpenProfile}>
          <b>{name?.trim().charAt(0).toUpperCase() || 'Я'}</b>
        </button>
        <button title="Выйти из аккаунта" onClick={onLogout}>
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
