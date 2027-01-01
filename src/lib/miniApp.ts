import { useEffect, useRef } from 'react';

interface WebApp {
  initData?: string;
  openLink?(url: string): void;
  HapticFeedback?: { selectionChanged(): void };
  requestWriteAccess?(cb: (allowed: boolean) => void): void;
  initDataUnsafe?: { user?: { allows_write_to_pm?: boolean } };
  colorScheme?: 'dark' | 'light';
  onEvent?(name: string, handler: () => void): void;
  offEvent?(name: string, handler: () => void): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  ready(): void;
  expand(): void;
  isVerticalSwipesEnabled?: boolean;
  disableVerticalSwipes?(): void;
  isVersionAtLeast(version: string): boolean;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

// Launch parameters select presentation only. They never identify an account.
let app: WebApp | undefined;
const backHandlers = new Set<() => void>();
const back = () => Array.from(backHandlers).at(-1)?.();

export function miniAppLink() {
  const url = 'https://t.me/fitai_67Bot/fitai';
  return matchMedia('(pointer: fine)').matches ? url + '?mode=compact' : url;
}

function syncBackButton() {
  if (!app?.isVersionAtLeast('6.1')) return;
  if (backHandlers.size) app.BackButton.show();
  else app.BackButton.hide();
}

export function useTelegramBack(active: boolean, close: () => void) {
  const handler = useRef(close);
  useEffect(() => {
    handler.current = close;
  });
  useEffect(() => {
    if (!active) return;
    const run = () => handler.current();
    backHandlers.add(run);
    syncBackButton();
    return () => {
      backHandlers.delete(run);
      syncBackButton();
    };
  }, [active]);
}

// Only Telegram's native header should minimize FitAI. This setting belongs
// to the WebView, so keep it across sheet exits, tab switches and sign-out.
function keepHeaderSwipeOnly() {
  if (app?.isVersionAtLeast('7.7')) app.disableVerticalSwipes?.();
}

export function useTelegram() {
  useEffect(() => {
    const script = document.getElementById('telegram-sdk');
    if (!script) return;
    const root = document.documentElement;
    const syncColors = () => {
      if (!app) return;
      const dark = root.classList.contains('dark');
      const paper = dark ? '#0e1917' : '#f4f6f1';
      if (app.isVersionAtLeast('6.1')) app.setBackgroundColor?.(paper);
      if (app.isVersionAtLeast('6.9')) app.setHeaderColor?.(paper);
      if (app.isVersionAtLeast('7.10')) app.setBottomBarColor?.(dark ? '#192825' : '#ffffff');
    };
    const observer = new MutationObserver(syncColors);
    const events = {
      themeChanged: () => window.dispatchEvent(new Event('fitai-theme')),
      activated: () => {
        keepHeaderSwipeOnly();
        window.dispatchEvent(new Event('fitai-activated'));
      },
      deactivated: () => window.dispatchEvent(new Event('fitai-deactivated')),
    };
    function connect() {
      const sdk = window.Telegram?.WebApp;
      if (!sdk || app) return;
      app = sdk;
      // The early splash may already have set this before React mounted.
      if (sdk.isVerticalSwipesEnabled !== false) keepHeaderSwipeOnly();
      const windowed = script?.dataset.windowed === 'true';
      root.dataset.telegram = windowed ? 'desktop' : 'true';
      if (sdk.isVersionAtLeast('6.1')) sdk.BackButton.onClick(back);
      for (const [name, handler] of Object.entries(events)) sdk.onEvent?.(name, handler);
      events.themeChanged();
      window.dispatchEvent(new Event('fitai-sdk-ready'));
      observer.observe(root, { attributes: true, attributeFilter: ['class'] });
      syncColors();
      syncBackButton();
      if (script && !script.dataset.ready) {
        sdk.ready();
        script.dataset.ready = 'true';
      }
      if (!windowed) sdk.expand();
    }
    // Older clients may only signal resuming with document visibility.
    const onVisibility = () => {
      if (!document.hidden) keepHeaderSwipeOnly();
    };
    document.addEventListener('visibilitychange', onVisibility);
    script.addEventListener('load', connect);
    connect();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      script.removeEventListener('load', connect);
      if (app?.isVersionAtLeast('6.1')) app.BackButton.offClick(back);
      for (const [name, handler] of Object.entries(events)) app?.offEvent?.(name, handler);
      app = undefined;
      delete document.documentElement.dataset.telegram;
    };
  }, []);
}
