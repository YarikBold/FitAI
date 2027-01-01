import { useState } from 'react';
import { Check, History, Play, Square, Trash2 } from 'lucide-react';
import type { FastingLog } from '../types';
import { clockTime, fastingWeek, hour, shortDuration } from '../lib/fasting';
import { getCorrectedNow } from '../lib/serverTime';

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const filters = ['7 дней', 'Цель достигнута', 'Все'];

export function FastingHistoryModal({
  fastingLogs,
  active,
  busy,
  onToggle,
  onDeleteLog,
}: {
  fastingLogs: FastingLog[];
  active: boolean;
  busy: boolean;
  onToggle: () => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState(0);
  const [confirm, setConfirm] = useState<string | null>(null);
  const week = fastingWeek(fastingLogs, getCorrectedNow());
  const rows =
    filter === 0
      ? week.recent
      : filter === 1
        ? week.sessions.filter((s) => s.log.status === 'completed')
        : week.sessions;
  const max = Math.max(hour, ...week.days.map((d) => d.duration));
  return (
    <section id="fasting-history-modal">
      <div className="fast-chart">
        <div>
          <strong>Время по дням</strong>
          <span>
            {dateLabel(week.days[0].start)} – {dateLabel(week.days[6].start)}
          </span>
        </div>
        <ol>
          {week.days.map((day) => (
            <li key={day.start} title={dateLabel(day.start) + ' · ' + shortDuration(day.duration)}>
              <span>
                {day.duration
                  ? day.duration < hour / 10
                    ? '<0,1'
                    : (day.duration / hour).toLocaleString('ru-RU', { maximumFractionDigits: 1 })
                  : '—'}
              </span>
              <div>
                <i style={{ height: day.duration ? Math.max(4, (day.duration / max) * 100) + '%' : '0' }} />
              </div>
              {new Date(day.start).toLocaleDateString('ru-RU', { weekday: 'short' })}
            </li>
          ))}
        </ol>
        <small>Часы за сутки · с учётом текущего таймера</small>
      </div>
      <dl className="fast-stats">
        <div>
          <dt>По плану</dt>
          <dd>{week.finished ? week.completed + ' из ' + week.finished : '—'}</dd>
        </div>
        <div>
          <dt>В среднем</dt>
          <dd>{week.finished ? shortDuration(week.average) : '—'}</dd>
        </div>
        <div>
          <dt>Максимум</dt>
          <dd>{week.finished ? shortDuration(week.longest) : '—'}</dd>
        </div>
      </dl>
      <p className="fast-hint">По завершённым таймерам за 7 дней</p>
      {active && (
        <button className="fast-apply" disabled={busy} onClick={onToggle}>
          <Square size={14} /> Завершить голодание
        </button>
      )}
      <div className="fast-filters">
        {filters.map((name, i) => (
          <button
            key={i}
            aria-pressed={i === filter}
            onClick={() => {
              setFilter(i);
              setConfirm(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {rows.length ? (
        rows.map(({ log, start, end, duration }) => (
          <div className="fast-log" key={log.id}>
            <div>
              <strong>
                {dateLabel(start)} · {shortDuration(duration)}
              </strong>
              <small>
                {clockTime(start)} – {log.status === 'active' ? 'сейчас' : clockTime(end)} · Цель{' '}
                {log.target_hours} ч
              </small>
              <small>
                {log.status === 'active'
                  ? 'Таймер идёт'
                  : log.status === 'completed'
                    ? 'Цель достигнута'
                    : 'Завершено раньше'}
              </small>
            </div>
            {log.status === 'active' ? (
              <i className="fast-live" />
            ) : confirm === log.id ? (
              <div>
                <button onClick={() => setConfirm(null)}>Отмена</button>
                <button
                  onClick={() => {
                    setConfirm(null);
                    void onDeleteLog(log.id);
                  }}
                >
                  Удалить
                </button>
              </div>
            ) : (
              <button aria-label={'Удалить запись за ' + dateLabel(start)} onClick={() => setConfirm(log.id)}>
                <Trash2 size={17} />
              </button>
            )}
          </div>
        ))
      ) : (
        <div className="fast-empty">
          {filter === 1 ? <Check size={23} /> : <History size={23} />}
          <p>
            {filter === 0
              ? 'За неделю записей пока нет'
              : filter === 1
                ? 'Нет записей с достигнутой целью'
                : 'Здесь появятся ваши замеры времени'}
          </p>
          {!active && filter !== 1 && (
            <button className="fast-apply" disabled={busy} onClick={onToggle}>
              <Play size={16} /> Начать голодание
            </button>
          )}
        </div>
      )}
    </section>
  );
}
