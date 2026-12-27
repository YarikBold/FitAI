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
    if (result !== 'identity verified' && result !== 'check unavailable') process.exitCode = 1;
  }
}
