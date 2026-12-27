import { useState, useEffect } from 'react';

export type SyncState = 'synced' | 'syncing' | 'offline' | 'error';

interface SyncEventDetail {
  status: SyncState;
  lastSyncedAt?: number;
  error?: string | null;
}

let globalSyncState: SyncState =
  typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing';
let globalLastSyncedAt: number = 0;
let globalSyncError: string | null = null;
let activeSyncCount = 0;

export function notifySyncStart() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    globalSyncState = 'offline';
    dispatchStatus();
    return;
  }
  activeSyncCount++;
  globalSyncState = 'syncing';
  globalSyncError = null;
  dispatchStatus();
}

export function notifySyncSuccess() {
  activeSyncCount = Math.max(0, activeSyncCount - 1);
  if (activeSyncCount === 0) {
    globalSyncState = typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced';
    globalLastSyncedAt = Date.now();
    globalSyncError = null;
    dispatchStatus();
  }
}

export function notifySyncError(err?: string) {
  activeSyncCount = Math.max(0, activeSyncCount - 1);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    globalSyncState = 'offline';
  } else {
    globalSyncState = 'error';
    globalSyncError = err || 'Сбой синхронизации';
  }
  dispatchStatus();
}

function dispatchStatus() {
  if (typeof window !== 'undefined') {
    const detail: SyncEventDetail = {
      status: globalSyncState,
      lastSyncedAt: globalLastSyncedAt,
      error: globalSyncError,
    };
    // Defer dispatching event to next microtask/tick to avoid React "Cannot update a component while rendering a different component"
    setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('calzen_sync_status', { detail }));
      }
    }, 0);
  }
}

export function useSyncStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [syncState, setSyncState] = useState<SyncState>(() => globalSyncState);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(() => globalLastSyncedAt);
  const [syncError, setSyncError] = useState<string | null>(() => globalSyncError);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (globalSyncState === 'offline') {
        globalSyncState = 'syncing';
      }
      dispatchStatus();
    };

    const handleOffline = () => {
      setIsOnline(false);
      globalSyncState = 'offline';
      dispatchStatus();
    };

    const handleSyncEvent = (e: Event) => {
      const customEvent = e as CustomEvent<SyncEventDetail>;
      if (customEvent.detail) {
        setSyncState(customEvent.detail.status);
        if (customEvent.detail.lastSyncedAt) {
          setLastSyncedAt(customEvent.detail.lastSyncedAt);
        }
        setSyncError(customEvent.detail.error || null);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('calzen_sync_status', handleSyncEvent);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('calzen_sync_status', handleSyncEvent);
    };
  }, []);

  return {
    isOnline,
    syncState: !isOnline ? 'offline' : syncState,
    lastSyncedAt,
    syncError,
  };
}
