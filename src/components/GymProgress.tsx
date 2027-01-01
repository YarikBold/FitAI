import { Choice } from './Choice';
import { useState } from 'react';
import { CalendarDays, ChevronDown, History, Repeat2, Trophy, TrendingUp, Target } from 'lucide-react';
import {
  muscle,
  chartSeries,
  describe,
  fmt,
  personal,
  shortDate,
  volume,
  type GymData,
  type Exercise,
  type Session,
} from '../lib/training';
import { getTodayString } from '../lib/storage';

export type GymProps = { data: GymData; lib: Map<string, Exercise> };
export function GymProgress({ data, lib, initial }: { initial?: string } & GymProps) {
  const options = data.exercises.filter(
    (e) =>
      data.sessions.some((s) => s.sets.some((r) => r.exercise === e.id)) ||
      data.records.some((x) => x.exercise === e.id),
  );
  const weekly = new Map<string, number>();
  const frequency = new Map<string, number>();
  for (const session of data.sessions) {
    const age = Date.parse(getTodayString()) - Date.parse(session.date);
    for (const id of new Set(session.sets.map((r) => r.exercise)))
      frequency.set(id, (frequency.get(id) || 0) + 1);
    if (age >= 0 && age < 7 * 86400000)
      for (const r of session.sets) {
        const exercise = lib.get(r.exercise);
        if (exercise) {
          const group = muscle(exercise);
          weekly.set(group, (weekly.get(group) || 0) + 1);
        }
      }
  }
  const [id, select] = useState(initial || [...frequency].sort((a, b) => b[1] - a[1])[0]?.[0]);
  const e = options.find((x) => x.id === id) || options[0];
  const [days, range] = useState(0);
  const [mode, metric] = useState('');
  const [cursor, point] = useState(-1);
  const records = options.map((x) => ({ x, best: personal(x, data) })).filter((r) => !!r.best);
  if (!e)
    return (
      <p className="gym-card">После первого сохранённого подхода здесь появятся графики и личные рекорды.</p>
    );
  const withKg = data.sessions.some((l) => l.sets.some((s) => s.exercise === e.id && s.weight > 0));
  const metrics = e.timed
    ? ['Время']
    : e.assisted
      ? ['Вес', 'Повторы']
      : withKg
        ? ['Вес', 'Объём', 'Повторы', '1ПМ']
        : ['Повторы'];
  const current = metrics.includes(mode) ? mode : metrics[0];
  const pts = chartSeries(data, e, current, days, getTodayString());
  const unit = current === 'Повторы' ? 'повт.' : current === 'Время' ? 'сек' : 'кг';
  const max = Math.max(...pts.map((p) => p.value)),
    min = Math.min(...pts.map((p) => p.value));
  const x = (i: number) => (pts.length === 1 ? 150 : 9 + (i * 282) / (pts.length - 1));
  const y = (n: number) => (max === min ? 61 : 107 - (88 * (n - min)) / (max - min));
  const line = pts.map((p, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(p.value)).join(' ');
  const index = cursor < 0 || cursor >= pts.length ? pts.length - 1 : cursor;
  const delta = pts.length > 1 ? pts[index].value - pts[0].value : 0;
  function choose(id: string) {
    select(id);
    metric('');
    point(-1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  return (
    <div className="gym-grid">
      <div className="gym-stack">
        <section className="gym-card gym-stack">
          <h3>
            <TrendingUp />
            Динамика
          </h3>
          <Choice aria-label="Упражнение для графика" value={e.id} onChange={(ev) => choose(ev.target.value)}>
            {options.map((x) => (
              <option
                key={x.id}
                value={x.id}
                title={muscle(x) + (x.last && !x.timed ? ' · ' + describe(x, x.last) : '')}
              >
                {x.name}
              </option>
            ))}
          </Choice>
          <div className="gym-switch">
            {metrics.map((m) => (
              <button
                key={m}
                aria-pressed={m === current}
                onClick={() => {
                  metric(m);
                  point(-1);
                }}
              >
                {m === 'Вес' && e.assisted ? 'Помощь' : m}
              </button>
            ))}
          </div>
          {pts.length ? (
            <>
              <div className="gym-line">
                <div>
                  <strong className="gym-num">
                    {fmt(pts[index].value)} {unit}
                  </strong>
                  <small>
                    {shortDate(pts[index].date)} {pts[index].date.slice(0, 4)}
                  </small>
                </div>
                {delta !== 0 && (
                  <b className="gym-chip">
                    {delta > 0 ? '+' : ''}
                    {fmt(delta)} {unit}
                  </b>
                )}
              </div>
              <div className="gym-chart" data-no-swipe>
                <svg viewBox="0 0 300 125" role="img" aria-label="Результаты по датам">
                  <defs>
                    <linearGradient id="gymFill" x2="0" y2="1">
                      <stop stopColor="currentColor" stopOpacity=".32" />
                      <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[19, 63, 107].map((h) => (
                    <path key={h} d={'M0 ' + h + 'H300'} stroke="var(--hair)" strokeDasharray="4 4" />
                  ))}
                  <path
                    d={line + ' L' + x(pts.length - 1) + ' 125 L' + x(0) + ' 125Z'}
                    fill="url(#gymFill)"
                  />
                  <path d={line} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                  <path d={'M' + x(index) + ' 0V125'} stroke="var(--apricot)" strokeDasharray="3 3" />
                  {pts.map((p, i) => (
                    <circle
                      key={p.date}
                      cx={x(i)}
                      cy={y(p.value)}
                      r={index === i ? 6 : pts.length < 30 ? 3 : 1}
                      fill={index === i ? 'var(--apricot)' : 'currentColor'}
                      stroke="var(--surface)"
                    />
                  ))}
                </svg>
                {pts.length > 1 && (
                  <input
                    type="range"
                    min="0"
                    max={pts.length - 1}
                    aria-label="Дата на графике"
                    value={index}
                    onChange={(ev) => point(Number(ev.target.value))}
                  />
                )}
              </div>
              <div className="gym-line">
                <small>{shortDate(pts[0].date)}</small>
                <small>{pts.length > 1 ? 'Проведи по графику' : 'Первая запись'}</small>
                <small>{shortDate(pts.at(-1)!.date)}</small>
              </div>
            </>
          ) : (
            <small>За этот период подходов нет.</small>
          )}
          <div className="gym-switch">
            {[30, 90, 0].map((n) => (
              <button
                key={n}
                aria-pressed={days === n}
                onClick={() => {
                  range(n);
                  point(-1);
                }}
              >
                {n ? n + ' дней' : 'Всё время'}
              </button>
            ))}
          </div>
          {current === '1ПМ' && (
            <small>Расчётный максимум на один повтор по формуле Эпли. Это оценка по лучшему подходу.</small>
          )}
          {e.assisted && <small>Чем меньше противовес, тем больше нагрузка.</small>}
        </section>
        {!!weekly.size && (
          <section className="gym-card gym-stack">
            <h3>Нагрузка за 7 дней</h3>
            {[...weekly]
              .sort((a, b) => b[1] - a[1])
              .map(([group, n]) => (
                <div key={group}>
                  <div className="gym-line">
                    <b>{group}</b>
                    <small>{n} подх.</small>
                  </div>
                  <progress max={Math.max(...weekly.values())} value={n} />
                </div>
              ))}
          </section>
        )}
        {!!data.goals.length && (
          <section className="gym-card gym-stack">
            <h3>
              <Target />
              Цели Antigravity
            </h3>
            {data.goals.map((g, i) => (
              <div key={i}>
                <b>{g.title}</b>
                <small>
                  {g.current} из {g.target} {g.unit}
                </small>
                <progress value={g.current || 0} max={g.target || 1} />
              </div>
            ))}
          </section>
        )}
      </div>
      <section className="gym-card">
        <h3>
          <Trophy />
          Личные рекорды
        </h3>
        <small>Лучший вес и повторы с ним, время или минимум помощи</small>
        {records.map(({ x, best }) => (
          <button className="gym-list" key={x.id} onClick={() => choose(x.id)}>
            <span>
              <b>{x.name}</b>
              <small>{best.date && shortDate(best.date)}</small>
            </span>
            <strong>{describe(x, best)}</strong>
          </button>
        ))}
      </section>
    </div>
  );
}
export function GymHistory({
  data,
  lib,
  repeat,
  choose,
  disabled,
}: GymProps & { repeat: (s: Session) => void; choose: (d: string) => void; disabled: boolean }) {
  const [month, filter] = useState('');
  const sessions = data.sessions.filter((l) => l.date.startsWith(month));
  return (
    <div className="gym-stack">
      <div className="gym-line">
        <h3>
          <History />
          Журнал
        </h3>
        <Choice aria-label="Месяц" value={month} onChange={(e) => filter(e.target.value)}>
          <option value="">Все месяцы</option>
          {[...new Set(data.sessions.map((s) => s.date.slice(0, 7)))].map((m) => (
            <option key={m} value={m}>
              {new Date(m + '-01T12:00:00').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </option>
          ))}
        </Choice>
      </div>
      {!sessions.length && <p className="gym-card">Здесь будет история тренировок.</p>}
      {sessions.map((s) => (
        <details key={s.id} className="gym-card">
          <summary className="gym-line">
            <span>
              <small>
                {shortDate(s.date)} {s.date.slice(0, 4)} · {s.minutes} мин
              </small>
              <b>{s.title}</b>
              <small>
                {s.cardio
                  ? fmt(s.distance) + ' км'
                  : s.sets.length + ' подх. · ' + fmt(volume(s.sets, lib)) + ' кг'}
              </small>
            </span>
            <ChevronDown />
          </summary>
          {[...new Set(s.sets.map((r) => r.exercise))].map((id) => (
            <div key={id} className="gym-list">
              <span>
                <b>{lib.get(id)?.name || 'Упражнение'}</b>
                <small>
                  {s.sets
                    .filter((r) => r.exercise === id)
                    .map((r) => describe(lib.get(id), r) + (r.rir == null ? '' : ' (RIR ' + r.rir + ')'))
                    .join(' · ')}
                </small>
              </span>
            </div>
          ))}
          {s.notes && s.notes !== s.title && <p>{s.notes}</p>}
          <div className="gym-line gym-pad">
            <button className="gym-quiet" onClick={() => choose(s.date)}>
              <CalendarDays />В дневник
            </button>
            {!disabled && (s.cardio || (s.sets.length > 0 && s.sets.every((r) => lib.has(r.exercise)))) && (
              <button className="gym-quiet" onClick={() => repeat(s)}>
                <Repeat2 />
                Повторить
              </button>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
