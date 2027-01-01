import { readPlan, type Plan } from './reminderPlan';
import { apiFetch } from './supabase';
import { loadActiveUserId, safeLocalStorage } from './storage';
import type { NotificationCategory } from './notificationTemplates';

let generation = 0;
let consent: { user: string; launch: string; tag: string; plan?: Plan } | null = null;
const key = (user: string) => 'fitai_telegram_reminders_v1_' + user;
const changed = () => window.dispatchEvent(new Event('fitai-telegram-consent'));
export function telegramEnabled() {
  return (
    !!consent &&
    consent.user === loadActiveUserId() &&
    consent.launch === window.Telegram?.WebApp?.initData &&
    safeLocalStorage.getItem(key(consent.user)) === consent.tag
  );
}
export function currentPlan() {
  return telegramEnabled() ? consent?.plan : undefined;
}
export async function savePlan(plan: Plan | null) {
  const user = loadActiveUserId(),
    launch = window.Telegram?.WebApp?.initData;
  if (!launch || !user || !telegramEnabled()) return false;
  if (!currentPlan() && !plan) {
    clearConsent();
    return true;
  }
  const request = ++generation;
  try {
    const result = await change(launch, { action: plan ? 'save' : 'off', plan });
    if (request !== generation || user !== loadActiveUserId() || launch !== window.Telegram?.WebApp?.initData)
      return false;
    if (plan && result.plan && consent) {
      consent = { ...consent, plan: result.plan };
      changed();
    } else if (!plan && result.ok) clearConsent();
    else return false;
    return true;
  } catch {
    return false;
  }
}
let restUpdate = Promise.resolve();
export function setRestDue(until: number | null) {
  const active = consent;
  if (!active || !currentPlan()?.rest) return;
  restUpdate = restUpdate
    .then(async () => {
      if (active.user !== loadActiveUserId() || active.launch !== window.Telegram?.WebApp?.initData) return;
      await change(active.launch, { action: 'rest', until });
    })
    .catch(() => {
      window.dispatchEvent(new Event('fitai-rest-failed'));
    });
}
async function change(initData: string, params: object) {
  const r = await apiFetch('/api/telegram/schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData, ...params }),
    signal: AbortSignal.timeout(10000),
    keepalive: true,
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
function clearConsent() {
  const user = loadActiveUserId();
  if (user) safeLocalStorage.removeItem(key(user));
  generation++;
  consent = null;
  changed();
}
async function post(path: 'session' | 'notify', initData: string, text?: string, category?: string) {
  return apiFetch('/api/telegram/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData, text: text?.replace(/<\/?b>/g, ''), category }),
    signal: AbortSignal.timeout(14000),
  });
}

// Persist only an opaque account-pair tag. Every new launch has to pass Telegram verification again.
export function watchTelegram(user: string) {
  if (user === 'demo') return;
  async function restore() {
    const launch = window.Telegram?.WebApp?.initData;
    const tag = safeLocalStorage.getItem(key(user));
    if (!launch || user !== loadActiveUserId() || changing) return;
    const current = ++generation;
    try {
      const r = await post('session', launch);
      if (!r.ok) return;
      const data = await r.json();
      if (
        current !== generation ||
        user !== loadActiveUserId() ||
        launch !== window.Telegram?.WebApp?.initData ||
        safeLocalStorage.getItem(key(user)) !== tag
      )
        return;
      if ('plan' in data) {
        const plan = readPlan(data.plan);
        if (!plan) {
          clearConsent();
          return;
        }
        safeLocalStorage.setItem(key(user), data.tag);
        consent = { user, launch, tag: data.tag, plan };
      } else if (tag && data.tag === tag) consent = { user, launch, tag };
      else return;
      changed();
    } catch {
      /* Retry when connectivity returns. */
    }
  }
  const events = ['fitai-sdk-ready', 'online', 'fitai-activated', 'fitai-refresh-reminders'];
  for (const name of events) window.addEventListener(name, restore);
  void restore();
  return () => {
    for (const name of events) window.removeEventListener(name, restore);
    generation++;
    consent = null;
  };
}

let changing = false;
export async function enableTelegram(plan?: Plan) {
  const request = ++generation;
  const user = loadActiveUserId();
  const app = window.Telegram?.WebApp;
  const launch = app?.initData;
  if (!user || !launch) return false;
  changing = true;
  const valid = () =>
    request === generation && user === loadActiveUserId() && launch === window.Telegram?.WebApp?.initData;
  try {
    if (
      app.requestWriteAccess &&
      app.isVersionAtLeast('6.9') &&
      !app.initDataUnsafe?.user?.allows_write_to_pm
    ) {
      const allowed = await new Promise<boolean>((resolve) => app.requestWriteAccess!(resolve));
      if (!allowed || !valid()) return false;
    }
    const r = await post(
      'notify',
      launch,
      'FitAI на связи!\n\nПробное сообщение. Расписание можно изменить в профиле, а отключить напоминания — командой /stop.',
      'welcome',
    );
    if (!r.ok) return false;
    const { tag } = await r.json();
    if (!valid() || typeof tag !== 'string' || !tag) return false;
    if (plan) {
      const result = await change(launch, { action: 'enable', plan });
      if (!result.plan || !valid()) return false;
    }
    safeLocalStorage.setItem(key(user), tag);
    consent = { user, launch, tag, plan };
    changed();
    return true;
  } catch (e) {
    if (e instanceof Error && e.message === '409') return 'conflict' as const;
    return false;
  } finally {
    changing = false;
  }
}
export async function sendTelegramBotMessage(text: string, category: NotificationCategory = 'reactivation') {
  if (!consent || !telegramEnabled()) return false;
  if (consent.plan && (category !== 'fasting_closed' || !consent.plan.fast)) return false;
  const current = consent;
  try {
    const r = await post('notify', current.launch, text, category);
    if (current === consent) {
      if (r.status === 410) clearConsent();
      else if (r.status === 401 || r.status === 403) {
        consent = null;
        changed();
      }
    }
    return r.ok;
  } catch {
    return false;
  }
}
