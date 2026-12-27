import { apiFetch } from './supabase';

export async function sendTelegramBotMessage(text: string) {
  const initData = window.Telegram?.WebApp?.initData;
  if (!initData) return false;
  try {
    const response = await apiFetch('/api/telegram/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, text: text.replace(/<\/?b>/g, '') }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
