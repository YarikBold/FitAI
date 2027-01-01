import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPublicEnv } from '../server/publicEnv';

test('Vite refuses server credentials without echoing their values', () => {
  const legacy = (role: string) =>
    'eyJ.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.fixture';
  checkPublicEnv({
    VITE_SUPABASE_URL: 'http://localhost:54321',
    VITE_SUPABASE_ANON_KEY: legacy('anon'),
    GEMINI_API_KEY: 'internal',
  });
  checkPublicEnv({
    VITE_SUPABASE_URL: 'https://test.invalid',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_test',
  });
  for (const [name, value] of [
    ['VITE_SUPABASE_ANON_KEY', legacy('service_role')],
    ['VITE_SUPABASE_ANON_KEY', 'sb_secret_fixture'],
    ['VITE_GEMINI_API_KEY', 'fixture'],
    ['VITE_TELEGRAM_BOT_TOKEN', 'fixture'],
    ['VITE_ANTIGRAVITY_USERS', 'fixture'],
    ['VITE_SUPABASE_URL', 'https://fixture@example.invalid'],
    ['VITE_SUPABASE_URL', 'http://example.invalid'],
  ])
    assert.throws(
      () => checkPublicEnv({ [name]: value }),
      (err: Error) => err.message.includes('VITE') && !err.message.includes(value),
    );
});
