import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90000,
  use: { baseURL: 'http://127.0.0.1:39149', viewport: { width: 375, height: 812 }, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:39149/api/health',
    timeout: 60000,
    env: {
      PORT: '39149',
      HOST: '127.0.0.1',
      DISABLE_HMR: 'true',
      VITE_SUPABASE_URL: 'https://demo.invalid',
      VITE_SUPABASE_ANON_KEY: 'test-key',
    },
  },
});
