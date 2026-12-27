import React from 'react';
import { X } from 'lucide-react';
import { SUPABASE_SQL_SCHEMA } from '../lib/supabase';

export function SupabaseModal({
  isOpen,
  onClose,
  onSyncNow,
  isSyncing,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSyncNow: () => void;
  isSyncing: boolean;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Экспорт в Supabase</h2>
          <button aria-label="Закрыть" onClick={onClose}>
            <X />
          </button>
        </div>
        <p>
          Скопировать сохранённый профиль и сводку выбранного дня в отдельную таблицу Supabase. Повторный
          экспорт обновит эту запись.
        </p>
        <details>
          <summary className="cursor-pointer">Настройка сервера и SQL</summary>
          <p className="my-2">
            Администратору нужно задать SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY на сервере и выполнить SQL в
            Supabase.
          </p>
          <pre className="bg-slate-900 text-white p-2 rounded-xl text-xs overflow-auto">
            {SUPABASE_SQL_SCHEMA}
          </pre>
        </details>
        <button
          onClick={onSyncNow}
          disabled={isSyncing}
          className="rounded-xl bg-emerald-700 text-white w-full p-3"
        >
          {isSyncing ? 'Отправляем…' : 'Экспортировать'}
        </button>
      </div>
    </div>
  );
}
