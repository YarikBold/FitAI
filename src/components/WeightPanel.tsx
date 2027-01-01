import { useMemo, useState } from 'react';
import { ChartSpline, Clock3, ChevronDown, ChevronRight, History, Scale, Trash2 } from 'lucide-react';
import type { WeightLog } from '../types';
import { recentWeights } from '../lib/progress';
import { dayLabel, deltaText, kg, weightDelta, weighTime, weightSeries } from '../lib/weight';
import { WeightChart } from './WeightChart';

interface PanelProps {
  weights: WeightLog[];
  end: string;
  onDelete?: (id: string) => void;
  onDay?: (date: string) => void;
}

function WeightList({
  entries,
  onDelete,
  onDay,
  records,
}: Pick<PanelProps, 'onDelete' | 'onDay'> & { entries: WeightLog[]; records: WeightLog[] }) {
  const [limit, setLimit] = useState(12);
  const [pending, setPending] = useState<string>();
  const first = records.indexOf(entries[0]);
  return (
    <div className="mass-history">
      <p className="mass-foot">Изменение с предыдущего замера</p>
      <ol>
        {entries.slice(0, limit).map((w, i) => {
          const older = records[first + i + 1];
          const delta = older ? weightDelta(w.weight_kg, older.weight_kg) : null;
          const time = weighTime(w.logged_at);
          const month = w.date.slice(0, 7);
          const date = new Date(w.date + 'T12:00:00');
          return (
            <li key={w.id} style={{ animationDelay: Math.min(i, 6) * 35 + 'ms' }}>
              {month !== entries[i - 1]?.date.slice(0, 7) && (
                <h4>{date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</h4>
              )}
              <div className="mass-row">
                <div className="mass-date" aria-hidden="true">
                  <b>{date.getDate()}</b>
                  {date.toLocaleDateString('ru-RU', { weekday: 'short' })}
                </div>
                <div className="mass-record">
                  <strong>{kg(w.weight_kg)} кг</strong>
                  <time dateTime={w.date}>
                    <span className="sr-only">{dayLabel(w.date, true)} </span>
                    {time && (
                      <>
                        <Clock3 size={12} />
                        {time}
                      </>
                    )}
                  </time>
                </div>
                {delta !== null && (
                  <span className="mass-delta">
                    {delta === 0 ? <span aria-label="Без изменений">±0,0 кг</span> : deltaText(delta)}
                  </span>
                )}
                {onDelete && (
                  <button
                    type="button"
                    aria-expanded={pending === w.id}
                    title="Удалить замер"
                    aria-label={'Удалить замер за ' + dayLabel(w.date) + ' ' + time}
                    onClick={() => setPending(pending === w.id ? undefined : w.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                {onDay && (
                  <button
                    type="button"
                    aria-label={'Открыть дневник за ' + dayLabel(w.date, true)}
                    onClick={() => onDay(w.date)}
                  >
                    <ChevronRight size={18} />
                  </button>
                )}
              </div>
              {pending === w.id && onDelete && (
                <div className="mass-delete">
                  <span>Удалить замер?</span>
                  <button type="button" onClick={() => setPending(undefined)}>
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPending(undefined);
                      onDelete(w.id);
                    }}
                  >
                    Удалить
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {entries.length > limit && (
        <button className="mass-day" type="button" onClick={() => setLimit((n) => n + 12)}>
          Показать ещё <ChevronDown size={16} />
        </button>
      )}
    </div>
  );
}

const ranges = [
  [7, '7 дней'],
  [30, '30 дней'],
  [90, '90 дней'],
  [0, 'Всё время'],
] as const;

export function WeightPanel({ weights, end, onDelete, onDay }: PanelProps) {
  const records = useMemo(
    () => recentWeights(weights).filter((w) => w.date <= end && Number.isFinite(w.weight_kg)),
    [weights, end],
  );
  const [history, setHistory] = useState(false);
  const [period, setPeriod] = useState(() => (weightSeries(records, end, 30).entries.length ? 30 : 0));
  const { points, entries } = useMemo(() => weightSeries(records, end, period), [records, end, period]);
  return (
    <section className="mass-panel" aria-label="Замеры и динамика веса">
      <div className="mass-tabs" role="group" aria-label="Отображение веса">
        <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>
          <ChartSpline size={17} />
          Динамика веса
        </button>
        <button type="button" aria-pressed={history} onClick={() => setHistory(true)}>
          <History size={17} />
          История{history && <span>{entries.length}</span>}
        </button>
      </div>
      {!!records.length && (
        <div className="mass-ranges" role="group" aria-label="Период замеров">
          {ranges.map(([days, label]) => (
            <button type="button" key={days} aria-pressed={period === days} onClick={() => setPeriod(days)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {!entries.length ? (
        <div className="mass-empty">
          <Scale size={23} />
          <div>
            <strong>{records.length ? 'За этот период замеров нет' : 'Пока нет замеров'}</strong>
            <p>
              {records.length
                ? 'Выберите другой период.'
                : onDay
                  ? 'Запишите вес через «+» в дневнике.'
                  : 'Сохраните первый замер, чтобы начать отслеживать вес.'}
            </p>
          </div>
        </div>
      ) : history ? (
        <WeightList key={period} entries={entries} records={records} onDelete={onDelete} onDay={onDay} />
      ) : (
        <WeightChart key={period} points={points} onDay={onDay} />
      )}
    </section>
  );
}
