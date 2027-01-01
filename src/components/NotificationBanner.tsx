import { useState } from 'react';
import { Bell } from 'lucide-react';
import {
  getNotificationPermission,
  isIosDevice,
  isIosStandalone,
  requestNotificationPermission,
} from '../lib/notifications';

export function NotificationBanner() {
  const [permission, setPermission] = useState(getNotificationPermission);
  const [busy, setBusy] = useState(false);
  const ios = isIosDevice() && !isIosStandalone();
  if (permission === 'unsupported' && !ios) return null;
  return (
    <section className="fit-block">
      <h3 className="flex items-center gap-2">
        <Bell size={17} />
        Уведомления браузера
      </h3>
      <p>
        {permission === 'granted'
          ? 'Включены, пока FitAI открыт. Отключить можно в настройках сайта.'
          : permission === 'denied'
            ? 'Уведомления заблокированы в настройках браузера.'
            : ios
              ? 'Добавь FitAI на экран «Домой» через меню «Поделиться».'
              : 'Напоминания о воде, питании и таймерах, пока сайт открыт.'}
      </p>
      {permission === 'default' && !ios && (
        <button
          type="button"
          className="fit-quiet"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              setPermission(await requestNotificationPermission());
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Проверяем…' : 'Включить в браузере'}
        </button>
      )}
    </section>
  );
}
