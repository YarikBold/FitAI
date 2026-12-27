// Push Notification Management and Local Scheduler Service
import { NotificationCategory, getRandomTemplate, NotificationTemplate } from './notificationTemplates';
import { initSupabase } from './supabase';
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

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      // Setup push subscription if available
      subscribeToWebPush().catch(() => {});
    }
    return permission;
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    return 'denied';
  }
}

/**
 * Subscribe client to Web Push (VAPID) and save subscription locally & in Supabase
 */
export async function subscribeToWebPush(userEmail?: string): Promise<PushSubscription | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      // In full production, you would provide applicationServerKey (VAPID public key)
      // If none provided, local Service Worker notifications still work seamlessly
      try {
        const vapidPublicKey = (import.meta as any).env?.VITE_VAPID_PUBLIC_KEY;
        if (vapidPublicKey) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
      } catch (subErr) {
        console.warn('Push subscription without VAPID key deferred:', subErr);
      }
    }

    if (subscription) {
      // Save subscription in localStorage
      localStorage.setItem('pwa_push_subscription', JSON.stringify(subscription));

      // Save to Supabase if connected
      const supabase = initSupabase();
      if (supabase) {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          const userId = user?.id;
          const subJson = subscription.toJSON();
          const p256dh = subJson.keys?.p256dh || '';
          const auth = subJson.keys?.auth || '';

          if (userId && subscription.endpoint) {
            const { error } = await supabase
              .from('user_push_subscriptions')
              .upsert(
                { user_id: userId, endpoint: subscription.endpoint, p256dh, auth },
                { onConflict: 'endpoint' },
              );
            if (error) throw error;
          }
        } catch (dbErr) {
          console.warn('Push subscription DB upsert error:', dbErr);
        }
      }
    }

    return subscription;
  } catch (err) {
    console.warn('Could not complete push subscription:', err);
    return null;
  }
}

/**
 * Helper to convert VAPID base64 key
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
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

  // 1. ALWAYS dispatch to Telegram bot immediately (unless skipped)
  if (!optionsOverride?.skipTelegram) {
    try {
      const tgMsg = `${title}\n\n${body}`;
      sendTelegramBotMessage(tgMsg).catch((err) => console.warn('TG dispatch error:', err));
    } catch (tgErr) {
      console.warn('TG dispatch caught:', tgErr);
    }
  }

  // 2. Local PWA Web Notification
  if (!isNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;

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
      const registration = await navigator.serviceWorker.ready;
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
    console.warn('Window Notification failed:', winErr);
    return false;
  }
}

// -------------------------------------------------------------
// Anti-Spam & Smart Condition Triggers
// -------------------------------------------------------------

/**
 * Check if food reminder should be sent at 14:00 or 19:00
 * Anti-spam rule: If user already logged food today before this hour, DO NOT spam.
 */
export function checkAndTriggerFoodReminder(todayMealsCount: number, currentHour: number): boolean {
  if (todayMealsCount > 0) {
    return false; // Already logged food today!
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const slotKey = `notif_sent_food_${todayStr}_${currentHour >= 18 ? 'evening' : 'afternoon'}`;

  if (localStorage.getItem(slotKey)) {
    return false; // Already sent for this time slot
  }

  const sent = sendNotification('food');
  if (sent) {
    localStorage.setItem(slotKey, 'true');
    return true;
  }
  return false;
}

/**
 * Check if water reminder should be sent at 14:00 or 19:00
 * Anti-spam rule: If user drank water recently (e.g. >= 500ml today or last intake < 3 hours ago), DO NOT spam.
 */
export function checkAndTriggerWaterReminder(todayWaterMl: number, currentHour: number): boolean {
  // If user already drank at least 750ml by 14:00, or 1500ml by 19:00, no need to alert
  const threshold = currentHour >= 18 ? 1500 : 750;
  if (todayWaterMl >= threshold) {
    return false;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const slotKey = `notif_sent_water_${todayStr}_${currentHour >= 18 ? 'evening' : 'afternoon'}`;

  if (localStorage.getItem(slotKey)) {
    return false;
  }

  const sent = sendNotification('water');
  if (sent) {
    localStorage.setItem(slotKey, 'true');
    return true;
  }
  return false;
}

/**
 * Check if steps reminder should be sent at 21:00
 * Anti-spam rule: If steps are already entered/synced (> 0), don't spam.
 */
export function checkAndTriggerStepsReminder(todaySteps: number): boolean {
  if (todaySteps > 0) {
    return false; // Steps already recorded today
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const slotKey = `notif_sent_steps_${todayStr}`;

  if (localStorage.getItem(slotKey)) {
    return false;
  }

  const sent = sendNotification('steps');
  if (sent) {
    localStorage.setItem(slotKey, 'true');
    return true;
  }
  return false;
}

/**
 * Check if 2-day inactivity reminder should be sent
 */
export function checkAndTriggerReactivation(lastActiveTimestampMs: number): boolean {
  const twoDaysMs = 48 * 60 * 60 * 1000;
  const now = Date.now();

  if (now - lastActiveTimestampMs < twoDaysMs) {
    return false; // Active recently
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const slotKey = `notif_sent_reactivation_${todayStr}`;

  if (localStorage.getItem(slotKey)) {
    return false;
  }

  const sent = sendNotification('reactivation');
  if (sent) {
    localStorage.setItem(slotKey, 'true');
    return true;
  }
  return false;
}
