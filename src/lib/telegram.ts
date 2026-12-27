import { apiFetch } from './supabase';
import { loadActiveUserId, safeLocalStorage } from './storage';
import type { NotificationCategory } from './notificationTemplates';

let generation = 0;
let consent: { user: string; launch: string; tag: string } | null = null;
const key = (user: string) => 'fitai_telegram_reminders_v1_' + user;
const changed = () => window.dispatchEvent(new Event('fitai-telegram-consent'));
export function telegramEnabled() {
  return (
    !!consent &&
    consent.user === loadActiveUserId() &&
    consent.launch === window.Telegram?.WebApp?.initData &&
    safeLocalStorage.getItem(key(consent.user)) === consent.tag
  );
}
export function disableTelegram() {
  const user = loadActiveUserId();
  if (user) safeLocalStorage.removeItem(key(user));
  generation++;
  consent = null;
  changed();
}
async function post(path: 'session' | 'notify', initData: string, text?: string, category?: string) {
  return apiFetch('/api/telegram/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData, text: text?.replace(/<\/?b>/g, ''), category }),
    signal: AbortSignal.timeout(14000),
  });
}

// Persist only an opaque account-pair tag. Every new launch has to pass Telegram verification again.
export function watchTelegram(user: string) {
  if (user === 'demo') return;
  async function restore() {
    const launch = window.Telegram?.WebApp?.initData;
    const tag = safeLocalStorage.getItem(key(user));
    if (!launch || !tag || user !== loadActiveUserId() || telegramEnabled()) return;
    const current = ++generation;
    try {
      const r = await post('session', launch);
      if (!r.ok || (await r.json()).tag !== tag) return;
      if (
        current !== generation ||
        user !== loadActiveUserId() ||
        launch !== window.Telegram?.WebApp?.initData ||
        safeLocalStorage.getItem(key(user)) !== tag
      )
        return;
      consent = { user, launch, tag };
      changed();
    } catch {
      /* Retry when connectivity returns. */
    }
  }
  const events = ['fitai-sdk-ready', 'online', 'fitai-activated', 'storage'];
  for (const name of events) window.addEventListener(name, restore);
  void restore();
  return () => {
    for (const name of events) window.removeEventListener(name, restore);
    generation++;
    consent = null;
  };
}

export async function enableTelegram() {
  const request = ++generation;
  const user = loadActiveUserId();
  const app = window.Telegram?.WebApp;
  const launch = app?.initData;
  if (!user || !launch) return false;
  const valid = () =>
    request === generation && user === loadActiveUserId() && launch === window.Telegram?.WebApp?.initData;
  try {
    if (
      app.requestWriteAccess &&
      app.isVersionAtLeast('6.9') &&
      !app.initDataUnsafe?.user?.allows_write_to_pm
    ) {
      const allowed = await new Promise<boolean>((resolve) => app.requestWriteAccess!(resolve));
      if (!allowed || !valid()) return false;
    }
    const r = await post(
      'notify',
      launch,
      'FitAI на связи!\n\nНапоминания включены. Изменить их можно в профиле.',
      'welcome',
    );
    if (!r.ok) return false;
    const { tag } = await r.json();
    if (!valid() || typeof tag !== 'string' || !tag) return false;
    safeLocalStorage.setItem(key(user), tag);
    consent = { user, launch, tag };
    changed();
    return true;
  } catch {
    return false;
  }
}
export async function sendTelegramBotMessage(text: string, category: NotificationCategory = 'reactivation') {
  if (!consent || !telegramEnabled()) return false;
  const current = consent;
  try {
    const r = await post('notify', current.launch, text, category);
    if (current === consent) {
      if (r.status === 410) disableTelegram();
      else if (r.status === 401 || r.status === 403) {
        consent = null;
        changed();
      }
    }
    return r.ok;
  } catch {
    return false;
  }
}
