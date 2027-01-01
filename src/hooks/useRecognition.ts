import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/supabase';
import { measurePlate } from '../lib/plateArea';

const messages: Record<number, string> = {
  401: 'Сессия истекла. Войдите в FitAI заново.',
  413: 'Запрос превышает 4 МБ. Уменьшите снимки или текст.',
  422: 'Еду не удалось различить. Снимите порцию целиком при хорошем освещении.',
  429: 'Слишком много запросов. Попробуйте через минуту.',
  502: 'Не удалось распознать запись. Уточните данные и повторите.',
  503: 'Распознавание временно недоступно. Повторите позже.',
  504: 'Время ожидания истекло. Попробуйте ещё раз.',
};

// A result belongs only to the inputs that produced it. Never reuse it after
// editing a note, changing a photo, or reopening the modal.
export function useRecognition<T>(
  route: 'analyze-food' | 'parse-text-voice' | 'generate-recipe' | 'fridge-recipe',
) {
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const current = useRef<AbortController | null>(null);
  function cancel() {
    current.current?.abort();
    current.current = null;
  }
  useEffect(() => cancel, []);
  function reset() {
    cancel();
    setBusy(false);
    setResult(null);
    setError(null);
  }
  async function recognize(body: unknown) {
    reset();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    const timer = window.setTimeout(() => controller.abort(), 45000);
    try {
      if (route === 'analyze-food') body = await measurePlate(body);
      if (controller.signal.aborted) return;
      const response = await apiFetch('/api/gemini/' + route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        if (current.current === controller)
          setError(
            response.status === 502 && route.endsWith('recipe')
              ? 'Не удалось составить рецепт. Повторите запрос.'
              : messages[response.status] || 'Проверьте данные и повторите запрос.',
          );
        return;
      }
      const value = await response.json();
      if (current.current === controller) setResult(value);
    } catch (e) {
      if (current.current !== controller) return;
      const message = e instanceof Error ? e.message : '';
      setError(
        controller.signal.aborted
          ? messages[504]
          : message.startsWith('Войдите') || message.startsWith('Запрос слишком')
            ? message
            : 'Проверьте подключение и повторите запрос.',
      );
    } finally {
      clearTimeout(timer);
      if (current.current === controller) {
        current.current = null;
        setBusy(false);
      }
    }
  }
  return { result, setResult, error, setError, busy, reset, recognize };
}
