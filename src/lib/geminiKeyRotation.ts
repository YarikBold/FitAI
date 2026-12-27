import { GoogleGenAI } from '@google/genai';

// Retrieve all Gemini API keys from environment
export function getGeminiApiKeys(): string[] {
  const keys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
  ].filter((k): k is string => Boolean(k && k.trim().length > 0));

  // Deduplicate keys while maintaining order
  return Array.from(new Set(keys));
}

let currentKeyIndex = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const getGeminiModel = () => process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';

/**
 * Executes a Gemini API call with automatic key rotation and exponential backoff
 * on 503 (High Demand / Overloaded), 429, 403, and network transient errors.
 */
export async function executeGeminiWithRotation<T>(
  operation: (ai: GoogleGenAI, keyIndex: number, attemptIndex: number) => Promise<T>,
): Promise<T> {
  const keys = getGeminiApiKeys();

  if (keys.length === 0) {
    throw new Error('GEMINI_API_KEY is missing in environment variables.');
  }

  const MAX_RETRIES = 2;
  let attempts = 0;
  let lastError: any = null;

  while (attempts < MAX_RETRIES) {
    const activeKeyIndex = (currentKeyIndex + attempts) % keys.length;
    const apiKey = keys[activeKeyIndex];

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 18000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const result = await operation(ai, activeKeyIndex, attempts);
      // Update global current key index to the successful key for subsequent calls
      currentKeyIndex = activeKeyIndex;
      return result;
    } catch (err: any) {
      lastError = err;
      const errMessage = String(err?.message || err?.status || err || '').toLowerCase();

      const isUnavailable503 =
        errMessage.includes('503') ||
        errMessage.includes('unavailable') ||
        errMessage.includes('high demand') ||
        errMessage.includes('overloaded') ||
        errMessage.includes('temporarily unavailable') ||
        errMessage.includes('service unavailable') ||
        err?.status === 503 ||
        err?.code === 503;

      const isRateLimitOrQuota =
        errMessage.includes('429') ||
        errMessage.includes('403') ||
        errMessage.includes('quota') ||
        errMessage.includes('resource_exhausted') ||
        errMessage.includes('rate limit') ||
        errMessage.includes('too many requests') ||
        errMessage.includes('over_query_limit') ||
        errMessage.includes('limit');

      const isNetworkTransient =
        errMessage.includes('econnreset') ||
        errMessage.includes('etimedout') ||
        errMessage.includes('fetch failed') ||
        errMessage.includes('socket hang up') ||
        errMessage.includes('500') ||
        errMessage.includes('504');

      if (isUnavailable503 || isRateLimitOrQuota || isNetworkTransient) {
        attempts++;
        // Exponential backoff with jitter: 1.2s -> 2.4s -> 3.6s ...
        const backoffMs = Math.min(
          6000,
          Math.round(1200 * Math.pow(1.4, attempts - 1) + Math.random() * 500),
        );

        console.warn(
          `[Gemini Rotation] Attempt ${attempts}/${MAX_RETRIES}: Key #${activeKeyIndex + 1} hit error (${
            isUnavailable503
              ? '503 High Demand / Unavailable'
              : isRateLimitOrQuota
                ? 'Rate limit / Quota (429/403)'
                : 'Transient network error'
          }). Pausing ${backoffMs}ms before next retry...`,
        );

        if (attempts < MAX_RETRIES) await sleep(backoffMs);

        if (attempts >= MAX_RETRIES) {
          break;
        }
      } else {
        // Non-recoverable client error
        throw err;
      }
    }
  }

  throw new Error(
    `Gemini API недоступен после ${MAX_RETRIES} попыток (503 High Demand / 429). Ошибка: ${
      lastError?.message || String(lastError)
    }`,
  );
}
