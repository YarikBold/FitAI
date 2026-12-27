import { fetchIcons } from '../server/telegramMessages.js';
import { pathToFileURL } from 'node:url';

// Only check the bot identity. Never log the request URL, response or error.
export async function checkBot(env: NodeJS.ProcessEnv, request = fetch) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (env.VERCEL_ENV !== 'production' || !token) return;
  if (!/^\d+:[\w-]+$/.test(token)) return 'invalid token format';
  try {
    const response = await request('https://api.telegram.org/bot' + token + '/getMe', {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401 || response.status === 404) return 'token rejected';
    if (!response.ok) return 'check unavailable';
    const { ok, result } = await response.json();
    if (!ok || !result?.is_bot || result.username?.toLowerCase() !== 'fitai_67bot') return 'bot mismatch';
    return 'identity verified';
  } catch {
    return 'check unavailable';
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkBot(process.env);
  if (result) {
    console.log('[FitAI] Telegram: ' + result);
    if (result === 'identity verified') {
      const token = process.env.TELEGRAM_BOT_TOKEN!;
      const icons = await fetchIcons(token);
      console.log('[FitAI] Telegram icons: ' + icons.length);
      try {
        const r = await fetch('https://api.telegram.org/bot' + token + '/getWebhookInfo', {
          redirect: 'error',
          signal: AbortSignal.timeout(4500),
        });
        const data = await r.json();
        if (data.ok)
          console.log(
            '[FitAI] Telegram webhook: ' +
              (!data.result.url
                ? 'unset'
                : data.result.url === process.env.FITAI_APP_URL + '/api/telegram-webhook'
                  ? 'fitai'
                  : 'external'),
          );
      } catch {
        console.log('[FitAI] Telegram webhook: unknown');
      }
    }
    if (result !== 'identity verified' && result !== 'check unavailable') process.exitCode = 1;
  }
}
