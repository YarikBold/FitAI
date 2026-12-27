// Push Notification Management and Local Scheduler Service
import { NotificationCategory, getRandomTemplate, NotificationTemplate } from './notificationTemplates';
import { getLocalDateString, safeLocalStorage } from './storage';
import { sendTelegramBotMessage } from './telegram';

export interface NotificationPayloadOptions {
  title?: string;
  body?: string;
  category?: NotificationCategory;
  tag?: string;
  url?: string;
  requireInteraction?: boolean;
  skipTelegram?: boolean;
}

/**
 * Check if the current browser supports Notification and Service Worker APIs
 */
export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Check if running on iOS (iPhone / iPad / iPod)
 */
export function isIosDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/**
 * Check if running as installed standalone PWA on iOS
 */
export function isIosStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const isStandalone = (window.navigator as any).standalone === true;
  const isDisplayStandalone = window.matchMedia('(display-mode: standalone)').matches;
  return isStandalone || isDisplayStandalone;
}

/**
 * Get current notification permission status safely
 */
export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

/**
 * Register Service Worker for PWA Web Push
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    return registration;
  } catch (err) {
    console.warn('Service Worker registration failed:', err);
    return null;
  }
}

/**
 * Request notification permission from user
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) {
    return 'denied';
  }

  try {
    // Also register service worker
    registerServiceWorker();

    // Browser permission is for local alerts only. Never enroll this device in Web Push here.
    return await Notification.requestPermission();
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return 'denied';
  }
}

/**
 * Send local notification (Active timer end, Fasting goal reached, Reminders)
 */
export async function sendNotification(
  categoryOrTemplate: NotificationCategory | NotificationTemplate,
  optionsOverride?: NotificationPayloadOptions,
): Promise<boolean> {
  let template: NotificationTemplate;
  if (typeof categoryOrTemplate === 'string') {
    template = getRandomTemplate(categoryOrTemplate);
  } else {
    template = categoryOrTemplate;
  }

  const title = optionsOverride?.title || template.title;
  const body = optionsOverride?.body || template.body;
  const tag = optionsOverride?.tag || template.tag || 'fitness-pwa';
  const url = optionsOverride?.url || template.url || '/';

  const telegram = optionsOverride?.skipTelegram
    ? Promise.resolve(false)
    : sendTelegramBotMessage(title + '\n\n' + body, template.category);
  if (window.Telegram?.WebApp?.initData) return telegram;
  if (!isNotificationSupported() || Notification.permission !== 'granted') return telegram;

  const notificationOptions: NotificationOptions & Record<string, any> = {
    body,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag,
    data: { url },
    renotify: true,
    requireInteraction: optionsOverride?.requireInteraction || false,
  };

  // Vibration feedback for mobile
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch {}
  }

  // 1. Try displaying via Service Worker registration (works when backgrounded / minimized)
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && registration.showNotification) {
        await registration.showNotification(title, notificationOptions);
        return true;
      }
    }
  } catch (swErr) {
    console.warn('SW notification fallback to window:', swErr);
  }

  // 2. Fallback to standard Window Notification constructor
  try {
    const notif = new Notification(title, notificationOptions);
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return true;
  } catch (winErr) {
    return telegram;
  }
}

// Only count a delivery if a channel accepted it. Prevent concurrent sends in this tab.
const sending = new Set<string>();
async function oncePerSlot(prefix: string, category: NotificationCategory, slot = '') {
  const key = prefix + 'notif_sent_' + category + '_' + getLocalDateString() + slot;
  if (sending.has(key) || safeLocalStorage.getItem(key)) return false;
  sending.add(key);
  try {
    const sent = await sendNotification(category);
    if (sent) safeLocalStorage.setItem(key, '1');
    return sent;
  } finally {
    sending.delete(key);
  }
}
export function checkAndTriggerFoodReminder(prefix: string, todayMealsCount: number, currentHour: number) {
  return todayMealsCount === 0 && oncePerSlot(prefix, 'food', currentHour >= 18 ? '_evening' : '_afternoon');
}
export function checkAndTriggerWaterReminder(prefix: string, todayWaterMl: number, currentHour: number) {
  return (
    todayWaterMl < (currentHour >= 18 ? 1500 : 750) &&
    oncePerSlot(prefix, 'water', currentHour >= 18 ? '_evening' : '_afternoon')
  );
}
export function checkAndTriggerStepsReminder(prefix: string, todaySteps: number) {
  return todaySteps === 0 && oncePerSlot(prefix, 'steps');
}
export function checkAndTriggerReactivation(prefix: string, lastActiveTimestampMs: number) {
  return Date.now() - lastActiveTimestampMs >= 48 * 3600 * 1000 && oncePerSlot(prefix, 'reactivation');
}
