import { useId, useState } from 'react';
import { Scale, Trash2, Check, X } from 'lucide-react';
import type { WeightLog } from '../types';

const kg = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function WeightTrend({ values }: { values: number[] }) {
  const id = useId();
  if (values.length < 2) return null;
  const min = Math.min(...values),
    max = Math.max(...values);
  const mid = (max + min) / 2;
  const y = (v: number) => 18 - (24 * (v - mid)) / Math.max(1, max - min);
  const line = values
    .map((value, i) => (i ? 'L' : 'M') + (4 + (72 * i) / (values.length - 1)) + ' ' + y(value))
    .join(' ');
  return (
    <svg
      className="weigh-trend"
      viewBox="0 0 82 38"
      role="img"
      aria-label={'Замеры по порядку, кг — ' + values.map(kg).join(' → ')}
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + ' L76 38 H4 Z'} fill={'url(#' + id + ')'} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="76" cy={y(values.at(-1)!)} r="3.6" fill="currentColor" />
    </svg>
  );
}

export function WeightEntry({
  log,
  time,
  records,
  remove,
}: {
  log: WeightLog;
  time: string;
  records: WeightLog[];
  remove?: (id: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const i = records.findIndex((item) => item.id === log.id);
  const values = (i < 0 ? [log] : records.slice(i, i + 7))
    .reverse()
    .map((w) => Number(w.weight_kg))
    .filter(Number.isFinite);
  const delta = values.length > 1 ? Math.round((values.at(-1)! - values.at(-2)!) * 100) / 100 : null;
  return (
    <>
      <span className="weigh-icon">
        <Scale size={23} strokeWidth={1.8} />
      </span>
      <div className="weigh-reading">
        <div>Замер веса{time && <time> · {time}</time>}</div>
        <strong>
          {kg(log.weight_kg)} <span>кг</span>
        </strong>
        {delta !== null && (
          <small aria-label="Изменение с предыдущего замера" title="С предыдущего замера">
            {delta === 0 ? 'Без изменений' : (delta > 0 ? '+' : '−') + kg(Math.abs(delta)) + ' кг'}
          </small>
        )}
      </div>
      {!confirm && <WeightTrend values={values} />}
      {remove &&
        (confirm ? (
          <div className="weigh-confirm">
            <button type="button" aria-label="Отменить удаление замера" onClick={() => setConfirm(false)}>
              <X size={17} />
            </button>
            <button type="button" aria-label="Подтвердить удаление замера" onClick={() => remove(log.id)}>
              <Check size={18} />
            </button>
          </div>
        ) : (
          <button type="button" title="Удалить замер веса" onClick={() => setConfirm(true)}>
            <Trash2 size={16} />
          </button>
        ))}
    </>
  );
}
