import React from 'react';
import { useSyncStatus } from '../lib/syncStatus';
export function SupabaseModal({
  temporary,
  isOpen,
  onClose,
  onSyncNow,
  isSyncing,
}: {
  temporary: boolean;
  isOpen: boolean;
  onClose: () => void;
  onSyncNow: () => void;
  isSyncing: boolean;
}) {
  const { syncState, syncError, lastSyncedAt } = useSyncStatus();
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Синхронизация"
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <h2 className="font-bold text-lg">Дневник в CalZen</h2>
        <p role="status">
          {temporary
            ? 'Изменения пока только в памяти. Не закрывайте FitAI до синхронизации.'
            : syncState === 'offline'
              ? 'Нет сети. Изменения остались на устройстве.'
              : syncError ||
                (syncState === 'syncing'
                  ? 'Проверяем дневник…'
                  : lastSyncedAt
                    ? 'Последняя проверка в ' + new Date(lastSyncedAt).toLocaleTimeString('ru-RU')
                    : 'Ожидаем подключения')}
        </p>
        <div className="flex justify-between">
          <button onClick={onClose}>Закрыть</button>
          <button
            disabled={isSyncing}
            onClick={onSyncNow}
            className="rounded-xl bg-orange-600 px-4 py-2 text-white"
          >
            Синхронизировать
          </button>
        </div>
      </section>
    </div>
  );
}
