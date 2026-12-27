import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configuredKeys, getEntryModel, keyNames } from '../server/geminiKeys';
import { checkPreviewKeys } from '../scripts/check-gemini';

const preview = { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'feat/studio-integration' };

test('Quick entry honors dedicated and project-wide model choices', () => {
  assert.equal(getEntryModel({}), 'gemini-3.1-flash-lite');
  assert.equal(getEntryModel({ GEMINI_MODEL: 'custom' }), 'custom');
  assert.equal(getEntryModel({ GEMINI_MODEL: 'custom', GEMINI_ENTRY_MODEL: ' quick ' }), 'quick');
});

test('Preview checks unique server keys only, never prompts or returns secrets', async () => {
  const env = {
    ...preview,
    GEMINI_API_KEY: ' fixture-a ',
    GEMINI_API_KEY_1: 'fixture-a',
    GEMINI_API_KEY_2: 'fixture-b',
    GEMINI_API_KEY_3: 'fixture-c',
    GEMINI_API_KEY_4: 'fixture-d',
    VITE_GEMINI_API_KEY: 'fixture-public',
  };
  const calls: string[] = [];
  const results = await checkPreviewKeys(env, async (url, opts) => {
    const key = new Headers(opts?.headers).get('x-goog-api-key')!;
    calls.push(key);
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite');
    assert.equal(opts?.redirect, 'error');
    assert.equal(opts?.body, undefined);
    if (key === 'fixture-b') return new Response('private response', { status: 403 });
    if (key === 'fixture-c') throw Error('private error');
    return Response.json({ supportedGenerationMethods: key === 'fixture-a' ? ['generateContent'] : [] });
  });
  assert.deepEqual(calls, ['fixture-a', 'fixture-b', 'fixture-c', 'fixture-d']);
  assert.deepEqual(results, [
    'GEMINI_API_KEY: model metadata OK',
    'GEMINI_API_KEY_2: HTTP 403',
    'GEMINI_API_KEY_3: check unavailable',
    'GEMINI_API_KEY_4: generateContent not confirmed',
    'GEMINI_API_KEY_1: duplicate',
  ]);
});

test('Checks stay off in production, other branches and when no server key is configured', async () => {
  let calls = 0;
  const mock = async () => {
    calls++;
    return new Response();
  };
  const env = { ...preview, GEMINI_API_KEY_4: 'fixture' };
  for (const scope of [{ VERCEL_ENV: 'production' }, { VERCEL_GIT_COMMIT_REF: 'other' }])
    assert.deepEqual(await checkPreviewKeys({ ...env, ...scope }, mock), []);
  assert.deepEqual(await checkPreviewKeys({ ...preview, VITE_GEMINI_API_KEY: 'fixture' }, mock), [
    'Gemini: no server keys configured',
  ]);
  assert.deepEqual(await checkPreviewKeys({ ...env, GEMINI_MODEL: '../other' }, mock), [
    'Gemini: invalid model name',
  ]);
  assert.equal(calls, 0);
  for (const name of keyNames)
    assert.deepEqual(configuredKeys({ [name]: '  fixture ' }), [{ name, key: 'fixture' }]);
});
