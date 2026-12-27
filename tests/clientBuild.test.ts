import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkClient } from '../scripts/check-client';

test('Inspect nested public assets and report only issue types and paths', () => {
  const root = mkdtempSync(join(tmpdir(), 'fitai-client-'));
  const jwt = (role: string) =>
    'eyJabc.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.fixture';
  try {
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), jwt('anon'));
    assert.deepEqual(checkClient(root), []);
    writeFileSync(join(root, 'assets/a.js'), jwt('service_role') + ' ' + 'sb_secret_' + 'x'.repeat(22));
    writeFileSync(join(root, '.env.local'), 'never-print-this');
    writeFileSync(join(root, 'assets/b.js.map'), '{}');
    writeFileSync(join(root, 'assets/c.js'), 'ANTIGRAVITY_USERS=never-print-this');
    assert.deepEqual(checkClient(root).sort(), [
      'credential: assets/a.js',
      'private file: .env.local',
      'private file: assets/b.js.map',
      'privileged key: assets/a.js',
      'server configuration: assets/c.js',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
