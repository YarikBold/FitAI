import { GoogleGenAI } from '@google/genai';
import { configuredKeys } from '../../server/geminiKeys.js';
export { getGeminiModel } from '../../server/geminiKeys.js';

// Retrieve all Gemini API keys from environment
export function getGeminiApiKeys(): string[] {
  return configuredKeys().map(({ key }) => key);
}

let currentKeyIndex = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
        // FitAI owns the retry budget. Do not retry inside each SDK call.
        retryOptions: { attempts: 1 },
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

      // The SDK can surface a request deadline as a native fetch AbortError
      // without a provider HTTP status or the word "timeout" in its message.
      const deadline =
        err?.status === 504 || /abort|timed? ?out|timeout/i.test(String(err?.name) + ' ' + errMessage);
      const isNetworkTransient =
        deadline ||
        errMessage.includes('econnreset') ||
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
                : deadline
                  ? 'Request deadline'
                  : 'Transient network error'
          }).${attempts < MAX_RETRIES ? ' Retrying shortly.' : ' Retry budget exhausted.'}`,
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

  throw lastError;
}
