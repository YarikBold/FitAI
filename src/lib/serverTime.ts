/**
 * Server Time Offset Utility
 * Synchronizes client clock with the authoritative server time
 * to prevent clock skew bugs across different devices (PC / Mobile).
 */

const STORAGE_KEY = 'calzen_server_time_offset_ms';

let inMemoryOffsetMs: number = (() => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed)) return parsed;
      }
    } catch {
      // fallback to 0
    }
  }
  return 0;
})();

/**
 * Updates the calculated time offset using server's current timestamp or ISO string.
 * timeOffset = serverNowMs - clientNowMs
 */
export function updateServerTimeOffset(serverNow: string | number | null | undefined): number {
  if (!serverNow) return inMemoryOffsetMs;

  let serverMs: number;
  if (typeof serverNow === 'number') {
    serverMs = serverNow;
  } else if (typeof serverNow === 'string') {
    serverMs = new Date(serverNow).getTime();
  } else {
    return inMemoryOffsetMs;
  }

  if (isNaN(serverMs)) return inMemoryOffsetMs;

  const clientNow = Date.now();
  const calculatedOffset = serverMs - clientNow;

  inMemoryOffsetMs = calculatedOffset;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, String(calculatedOffset));
      window.dispatchEvent(
        new CustomEvent('calzen_server_time_offset_updated', { detail: { offset: calculatedOffset } }),
      );
    } catch {
      // ignore
    }
  }

  return calculatedOffset;
}

/**
 * Returns the current time offset in milliseconds.
 */
export function getServerTimeOffset(): number {
  return inMemoryOffsetMs;
}

/**
 * Returns current timestamp in synchronized server time.
 */
export function getCorrectedNow(customOffset?: number): number {
  const offset = typeof customOffset === 'number' ? customOffset : inMemoryOffsetMs;
  return Date.now() + offset;
}

/**
 * Returns a Date object initialized to synchronized server time.
 */
export function getCorrectedDate(customOffset?: number): Date {
  return new Date(getCorrectedNow(customOffset));
}

/**
 * Returns an ISO timestamp string in synchronized server time.
 */
export function getCorrectedIso(customOffset?: number): string {
  return new Date(getCorrectedNow(customOffset)).toISOString();
}

/**
 * Asynchronously synchronizes client clock with the server /api/time endpoint.
 */
export async function syncServerTime(): Promise<number> {
  try {
    const startTime = Date.now();
    const res = await fetch('/api/time', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const endTime = Date.now();
      // Account for half round-trip network latency
      const roundTripLatency = Math.max(0, endTime - startTime) / 2;
      const rawServerMs =
        typeof data.server_timestamp === 'number'
          ? data.server_timestamp
          : new Date(data.server_now).getTime();

      if (!isNaN(rawServerMs)) {
        const estimatedServerNow = rawServerMs + roundTripLatency;
        return updateServerTimeOffset(estimatedServerNow);
      }
    }
  } catch (e) {
    // offline or backend unreachable; keep stored offset
  }
  return inMemoryOffsetMs;
}

// Auto-sync on script execution and browser events if in browser
if (typeof window !== 'undefined') {
  // Sync immediately
  syncServerTime();

  // Sync on window focus or re-connecting online
  window.addEventListener('focus', () => {
    syncServerTime();
  });
  window.addEventListener('online', () => {
    syncServerTime();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncServerTime();
    }
  });
}
