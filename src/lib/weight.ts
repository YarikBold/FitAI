import type { WeightLog } from '../types';

export const kg = (n: number) =>
  n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
export const weightDelta = (value: number, previous: number) => Math.round((value - previous) * 100) / 100;
export const deltaText = (delta: number) =>
  delta === 0 ? 'Без изменений' : (delta > 0 ? '+' : '−') + kg(Math.abs(delta)) + ' кг';

export function parseWeight(raw: string) {
  const clean = raw.trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d)?$/.test(clean)) return null;
  const n = Number(clean);
  return n >= 20.1 && n <= 299.9 ? n : null;
}

export function weighTime(raw?: string) {
  if (!raw || /^\d{4}-\d\d-\d\d$/.test(raw)) return '';
  if (/^\d\d:\d\d(?::\d\d)?$/.test(raw)) return raw.slice(0, 5);
  const date = new Date(raw);
  return Number.isNaN(+date) ? '' : date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function dayLabel(key: string, year = false) {
  return new Date(key + 'T12:00:00').toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
  });
}

// ISO calendar days are stored in the user's local calendar. Treat them as
// ordinal dates for spacing and filtering, so daylight saving can't shift them.
const ordinal = (day: string) => Date.parse(day + 'T00:00:00Z') / 86400000;
export function weightSeries(records: WeightLog[], end: string, days: number) {
  const first = days ? ordinal(end) - days + 1 : -Infinity;
  // records is newest first, including same-day entries.
  const entries = records.filter(
    (r) => r.date <= end && ordinal(r.date) >= first && Number.isFinite(r.weight_kg),
  );
  const points = entries.filter((r, i) => !i || entries[i - 1].date !== r.date).reverse();
  return { entries, points };
}

export function weightPlot(points: WeightLog[]) {
  const values = points.map((p) => p.weight_kg);
  const min = Math.min(...values),
    max = Math.max(...values);
  const average = values.reduce((a, b) => a + b, 0) / values.length;
  const step = Math.max(0.5, Math.ceil((max - min) * 6) / 10);
  const middle = Math.round((max + min) * 5) / 10;
  const start = ordinal(points[0].date);
  const span = ordinal(points.at(-1)!.date) - start;
  const coords = points.map((p) => ({
    x: span ? 8 + (284 * (ordinal(p.date) - start)) / span : 150,
    y: 66 - (50 * (p.weight_kg - middle)) / step,
  }));
  // Horizontal tangents through each sample stop the curve overshooting real extrema.
  const path = coords
    .map(({ x, y }, i) => {
      if (!i) return 'M' + x + ' ' + y;
      const prev = coords[i - 1];
      const bend = (x - prev.x) * 0.38;
      return 'C' + (prev.x + bend) + ' ' + prev.y + ' ' + (x - bend) + ' ' + y + ' ' + x + ' ' + y;
    })
    .join(' ');
  return { coords, path, min, max, average, ticks: [middle + step, middle, middle - step], span, start };
}
