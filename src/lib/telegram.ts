import { apiFetch } from './supabase';
import { loadActiveUserId } from './storage';

// Consent lasts only for this account and Mini App launch. This is not a permanent binding.
let generation = 0;
let consent: { user: string; launch: string } | null = null;
export function disableTelegram() {
  generation++;
  consent = null;
}
export function telegramEnabled() {
  return (
    !!consent && consent.user === loadActiveUserId() && consent.launch === window.Telegram?.WebApp?.initData
  );
}
async function deliver(text: string, initData: string) {
  try {
    const response = await apiFetch('/api/telegram/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, text: text.replace(/<\/?b>/g, '') }),
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401 || response.status === 403) disableTelegram();
    return response.ok;
  } catch {
    return false;
  }
}
export async function enableTelegram() {
  const request = ++generation;
  const user = loadActiveUserId();
  const launch = window.Telegram?.WebApp?.initData;
  if (!user || !launch) return false;
  const ok = await deliver('FitAI на связи! Напоминания включены для этого запуска.', launch);
  if (
    request !== generation ||
    !ok ||
    user !== loadActiveUserId() ||
    launch !== window.Telegram?.WebApp?.initData
  )
    return false;
  consent = { user, launch };
  return true;
}
export async function sendTelegramBotMessage(text: string) {
  if (!consent || !telegramEnabled()) return false;
  return deliver(text, consent.launch);
}
