import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { DEFAULT_PROFILE } from '../src/lib/storage';

test('legacy cloud profiles require provisioning and survive a restart', { timeout: 30000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'fitai-test-'));
  const email = 'legacy@example.org',
    password = 'synthetic-password';
  const legacy = join(directory, 'legacy.json');
  const data = {
    profile: { ...DEFAULT_PROFILE, user_id: email },
    meals: [],
    weights: [],
    workouts: [],
    notes: [],
    water: {},
    steps: {},
    favorites: [],
  };
  const run = async (initial: object, check: (url: string) => Promise<void>) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts', '--production'], {
      windowsHide: true,
      env: {
        ...process.env,
        FITAI_DB: join(directory, 'test.sqlite'),
        FITAI_LEGACY: legacy,
        APP_URL: '',
        PORT: '0',
        HOST: '127.0.0.1',
        FITAI_INITIAL_PASSWORDS: JSON.stringify(initial),
      },
    });
    try {
      const url = await new Promise<string>((resolve, reject) => {
        child.once('exit', () => reject(new Error('Server stopped')));
        child.stdout.on('data', (chunk) => {
          const match = String(chunk).match(/localhost:(\d+)/);
          if (match) resolve('http://127.0.0.1:' + match[1]);
        });
      });
      await check(url);
    } finally {
      if (child.exitCode === null) {
        const closed = once(child, 'exit');
        child.kill();
        await closed;
      }
    }
  };
  const headers = { 'Content-Type': 'application/json' };
  const auth = (url: string, register = false) =>
    fetch(url + '/api/auth', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password, register }),
    });
  try {
    await writeFile(legacy, JSON.stringify({ [email]: data }));
    await run({ [email]: password }, async (url) => {
      assert.equal((await auth(url, true)).status, 403);
      const login = await auth(url);
      const cookie = login.headers.get('set-cookie')!.split(';')[0];
      const result = await (await fetch(url + '/api/sync/get', { headers: { cookie } })).json();
      assert.equal(result.data.profile.user_id, email);
      const updated = { ...result.data, notes: [{ id: 'one', title: 'Тест', content: 'Текст' }] };
      const saved = await fetch(url + '/api/sync/save', {
        method: 'POST',
        headers: { ...headers, cookie },
        body: JSON.stringify({ id: result.id, version: 0, data: updated }),
      });
      assert.equal(saved.status, 200);
    });
    await run({}, async (url) => {
      const login = await auth(url);
      const cookie = login.headers.get('set-cookie')!.split(';')[0];
      const result = await (await fetch(url + '/api/sync/get', { headers: { cookie } })).json();
      assert.equal(result.version, 1);
      assert.equal(result.data.notes[0].content, 'Текст');
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
