// Runs in Vite's Node process before replacing browser environment variables.
export function checkPublicEnv(env: Record<string, string>) {
  for (const [name, raw] of Object.entries(env)) {
    if (!name.startsWith('VITE_') || !raw) continue;
    const value = raw.trim();
    const reject = () => {
      throw new Error(
        'В публичных переменных VITE обнаружена серверная настройка. Проверьте конфигурацию окружения.',
      );
    };
    if (
      /GEMINI_API_KEY|TELEGRAM_(BOT_TOKEN|WEBHOOK_SECRET)|ANTIGRAVITY_USERS|SERVICE_ROLE|PRIVATE_KEY|DATABASE_URL/i.test(
        name,
      ) ||
      /^(sb_secret_|AIza|\d{7,15}:[\w-]{30,})/.test(value)
    )
      reject();
    if (name === 'VITE_SUPABASE_ANON_KEY' && value.startsWith('eyJ')) {
      // Old Supabase anon keys are JWTs. This is a build check, never an auth decision.
      let role: unknown;
      try {
        role = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString('utf8')).role;
      } catch {
        reject();
      }
      if (role !== 'anon') reject();
    }
    if (name === 'VITE_SUPABASE_URL') {
      let url: URL;
      try {
        url = new URL(value);
      } catch {
        return reject();
      }
      if (
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        (url.protocol !== 'https:' &&
          !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
      )
        reject();
    }
  }
}
