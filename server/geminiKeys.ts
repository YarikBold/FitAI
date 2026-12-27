export const keyNames = [
  'GEMINI_API_KEY',
  'GEMINI_API_KEY_1',
  'GEMINI_API_KEY_2',
  'GEMINI_API_KEY_3',
  'GEMINI_API_KEY_4',
] as const;

export function configuredKeys(env: NodeJS.ProcessEnv = process.env) {
  const seen = new Set<string>();
  return keyNames.flatMap((name) => {
    const key = env[name]?.trim();
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{ name, key }];
  });
}

export const getGeminiModel = (env: NodeJS.ProcessEnv = process.env) =>
  env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';

// Keep interactive diary input independent of the model used for long plans.
export const getEntryModel = (env: NodeJS.ProcessEnv = process.env) =>
  env.GEMINI_ENTRY_MODEL?.trim() || env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';
