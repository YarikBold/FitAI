import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 25000,
  use: {
    baseURL: 'http://127.0.0.1:39171',
    viewport: { width: 375, height: 812 },
    actionTimeout: 5500,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node dist/server.cjs --production',
    url: 'http://127.0.0.1:39171/api/health',
    env: {
      PORT: '39171',
      HOST: '127.0.0.1',
      FITAI_DB: ':memory:',
      FITAI_LEGACY: 'tests/nonexistent.json',
      FITAI_INITIAL_PASSWORDS: '{}',
      FITAI_REGISTRATION: 'open',
      GEMINI_API_KEY: '',
      APP_URL: '',
      ANTIGRAVITY_URL: '',
      SUPABASE_URL: '',
    },
  },
});
