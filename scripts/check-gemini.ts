import { pathToFileURL } from 'node:url';
import { configuredKeys, getGeminiModel, keyNames } from '../server/geminiKeys.js';

// Preview-only diagnostic. No prompts, user sessions, database access or public endpoint.
export async function checkPreviewKeys(env: NodeJS.ProcessEnv, request = fetch): Promise<string[]> {
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== 'feat/studio-integration') return [];
  const keys = configuredKeys(env);
  if (!keys.length) return ['Gemini: no server keys configured'];
  const model = getGeminiModel(env).replace(/^models\//, '');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(model)) return ['Gemini: invalid model name'];
  const results = await Promise.all(
    keys.map(async ({ name, key }) => {
      // Never log provider content, exception text, URLs, key fragments or fingerprints.
      try {
        const response = await request('https://generativelanguage.googleapis.com/v1beta/models/' + model, {
          headers: { 'x-goog-api-key': key },
          signal: AbortSignal.timeout(8000),
          redirect: 'error',
        });
        if (!response.ok) return name + ': HTTP ' + response.status;
        const data = await response.json();
        const methods = data?.supportedGenerationMethods;
        return (
          name +
          (Array.isArray(methods) && methods.includes('generateContent')
            ? ': model metadata OK'
            : ': generateContent not confirmed')
        );
      } catch {
        return name + ': check unavailable';
      }
    }),
  );
  for (const name of keyNames) {
    if (env[name]?.trim() && !keys.some((entry) => entry.name === name)) results.push(name + ': duplicate');
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const result of await checkPreviewKeys(process.env)) console.log('[FitAI] ' + result);
}
