import { useEffect, useRef } from 'react';

interface WebApp {
  initData?: string;
  colorScheme?: 'dark' | 'light';
  onEvent?(name: string, handler: () => void): void;
  offEvent?(name: string, handler: () => void): void;
  ready(): void;
  expand(): void;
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

export function useTelegram() {
  useEffect(() => {
    const script = document.getElementById('telegram-sdk');
    if (!script) return;
    const events = {
      themeChanged: () => window.dispatchEvent(new Event('fitai-theme')),
      activated: () => window.dispatchEvent(new Event('fitai-activated')),
      deactivated: () => window.dispatchEvent(new Event('fitai-deactivated')),
    };
    function connect() {
      const sdk = window.Telegram?.WebApp;
      if (!sdk || app) return;
      app = sdk;
      document.documentElement.dataset.telegram = 'true';
      if (sdk.isVersionAtLeast('6.1')) sdk.BackButton.onClick(back);
      for (const [name, handler] of Object.entries(events)) sdk.onEvent?.(name, handler);
      events.themeChanged();
      syncBackButton();
      sdk.ready();
      sdk.expand();
    }
    script.addEventListener('load', connect);
    connect();
    return () => {
      script.removeEventListener('load', connect);
      if (app?.isVersionAtLeast('6.1')) app.BackButton.offClick(back);
      for (const [name, handler] of Object.entries(events)) app?.offEvent?.(name, handler);
      app = undefined;
      delete document.documentElement.dataset.telegram;
    };
  }, []);
}
