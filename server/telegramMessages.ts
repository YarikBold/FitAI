import { createHmac } from 'node:crypto';

// An account-scoped preference identifier, never accepted as authorization.
export function reminderTag(user: string, chat: number, token: string) {
  return createHmac('sha256', token)
    .update(JSON.stringify(['fitai-reminders-v1', user, chat]))
    .digest('base64url');
}

const actions = {
  welcome: ['✨', 'Открыть FitAI', 'diary'],
  food: ['🍽', 'Добавить еду', 'add'],
  water: ['💧', 'Отметить воду', 'water'],
  steps: ['👟', 'Записать шаги', 'steps'],
  fasting_open: ['🍽', 'Открыть дневник', 'diary'],
  fasting_closed: ['⏳', 'Открыть дневник', 'diary'],
  workout_rest: ['💪', 'К тренировке', 'schedule'],
  reactivation: ['🔥', 'Открыть FitAI', 'diary'],
  stats: ['📊', 'Мой прогресс', 'stats'],
  coach: ['⚡', 'Задать вопрос', 'coach'],
} as const;
type Icon = { emoji: string; custom_emoji_id: string };
const plain = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const baseEmoji = (s: string) => s.replaceAll('\uFE0F', '');
let icons: Promise<Icon[]> | undefined;
let expires = 0;

export async function fetchIcons(token: string, request = fetch): Promise<Icon[]> {
  try {
    const r = await request('https://api.telegram.org/bot' + token + '/getForumTopicIconStickers', {
      method: 'POST',
      body: '{}',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return [];
    const data = await r.json();
    if (!data.ok || !Array.isArray(data.result)) return [];
    return data.result.filter(
      (s: Icon) =>
        typeof s?.emoji === 'string' &&
        /\p{Extended_Pictographic}/u.test(s.emoji) &&
        /^\d+$/.test(s.custom_emoji_id),
    );
  } catch {
    return [];
  }
}
function catalogue(token: string) {
  if (!icons || Date.now() > expires) {
    expires = Date.now() + 3600000;
    icons = fetchIcons(token).then((list) => {
      if (!list.length) expires = Date.now() + 60000;
      return list;
    });
  }
  return icons;
}
function iconFor(icons: Icon[], symbol: string) {
  for (const emoji of [symbol, '🔥', '⚡', '⭐', '💎', '❤️', '✅', '👍']) {
    const match = icons.find((s) => baseEmoji(s.emoji) === baseEmoji(emoji));
    if (match) return match;
  }
}
export function formatReminder(text: string, category: unknown, appUrl: string | undefined, icons: Icon[]) {
  const key =
    typeof category === 'string' && Object.hasOwn(actions, category)
      ? (category as keyof typeof actions)
      : 'reactivation';
  const [symbol, label, target] = actions[key];
  const icon = iconFor(icons, symbol);
  const [first, ...rest] = text.trim().split(/\n+/);
  const title =
    first
      .replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s+)|(?:\s+\p{Extended_Pictographic}\uFE0F?)$/gu, '')
      .trim() || 'FitAI';
  const body = rest.join('\n').trim();
  const badge = icon
    ? '<tg-emoji emoji-id="' + icon.custom_emoji_id + '">' + plain(icon.emoji) + '</tg-emoji>'
    : symbol;
  const quote = body.length > 260 ? '<blockquote expandable>' : '<blockquote>';
  const html =
    badge + ' <b>' + plain(title) + '</b>' + (body ? '\n\n' + quote + plain(body) + '</blockquote>' : '');
  const button = (name: string, page: string, style: 'primary' | 'success', emoji?: Icon) => {
    const url = new URL(appUrl!);
    if (page !== 'diary') url.searchParams.set('fitai', page);
    return {
      text: name,
      style,
      web_app: { url: page === 'diary' ? appUrl : url.href },
      ...(emoji ? { icon_custom_emoji_id: emoji.custom_emoji_id } : {}),
    };
  };
  const keyboard = appUrl?.startsWith('https://')
    ? [
        [button(label, target, key === 'water' || key === 'steps' ? 'primary' : 'success', icon)],
        ...(key === 'welcome'
          ? [[button('Прогресс', 'stats', 'primary'), button('Тренер', 'coach', 'primary')]]
          : []),
      ]
    : undefined;
  return {
    text: html,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  };
}

export async function sendReminder(
  token: string,
  chat: number,
  text: string,
  category: unknown,
  appUrl = process.env.FITAI_APP_URL,
) {
  const icons = await catalogue(token);
  const send = (list: Icon[]) =>
    fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(6500),
      body: JSON.stringify({ chat_id: chat, ...formatReminder(text, category, appUrl, list) }),
    });
  let response = await send(icons);
  // Retry a rejected custom emoji only. Never duplicate a send after an ambiguous network failure.
  if (response.status === 400 && icons.length) {
    const error = await response.json().catch(() => null);
    if (/emoji|premium|entit|sticker|document_id/i.test(error?.description ?? '')) response = await send([]);
  }
  if (response.status === 403) return 410;
  return response.ok && (await response.json()).ok ? 200 : 502;
}
