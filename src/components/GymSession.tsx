import { Choice } from './Choice';
import { Technique, NextSet } from './GymTools';
import { Circle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Dumbbell,
  Minus,
  Plus,
  RefreshCw,
  Search,
  TimerReset,
  Trash2,
  X,
} from 'lucide-react';
import {
  clock,
  completed,
  describe,
  fmt,
  makeBlock,
  muscle,
  num,
  volume,
  type Draft,
  type Block,
  type Exercise,
  type Row,
  type Session,
} from '../lib/training';
import { useTelegramBack } from '../lib/miniApp';
import { setRestDue } from '../lib/telegram';
import { getTodayString } from '../lib/storage';
import type { GymProps } from './GymProgress';

function Plates({ weight }: { weight: number }) {
  if (!(weight >= 20 && weight <= 600)) return null;
  let remaining = (weight - 20) / 2;
  const plates: number[] = [];
  for (const n of [25, 20, 15, 10, 5, 2.5, 1.25])
    while (remaining >= n) {
      plates.push(n);
      remaining -= n;
    }
  return (
    <details className="gym-help">
      <summary>Блины и разминка</summary>
      <p>
        Гриф 20 кг
        {weight > 20
          ? ' · на сторону ' + [...plates, ...(remaining ? [remaining] : [])].map(fmt).join(' + ') + ' кг'
          : ''}
      </p>
      {weight >= 40 && (
        <p>
          Разминка ·{' '}
          {[0.4, 0.6, 0.8]
            .map((p, i) => fmt(Math.max(20, Math.round((p * weight) / 2.5) * 2.5)) + ' × ' + [8, 5, 2][i])
            .join(' · ')}
        </p>
      )}
    </details>
  );
}
type Props = GymProps & {
  draft: Draft;
  change: (d: Draft | null) => void;
  close: () => void;
  save: (s: Session & { bench?: boolean }) => void;
  busy: boolean;
  error: string;
};
export function GymSession({ draft: d, lib, data, change, close, save, busy, error }: Props) {
  const [now, tick] = useState(Date.now);
  const [picker, pick] = useState<number | null>(null);
  const [query, search] = useState('');
  const [group, filter] = useState('');
  const [discard, ask] = useState(false);
  const [review, finish] = useState(!!d.pending || d.cardio);
  const [override, duration] = useState(d.minutes);
  const patch = (p: Partial<Draft>) => change({ ...d, ...p });
  const back = () => {
    if (picker !== null) pick(null);
    else if (discard) ask(false);
    else if (review && !d.pending && !d.cardio) finish(false);
    else close();
  };
  useTelegramBack(true, back);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - d.started) / 1000));
  const rest = Math.max(0, Math.ceil((d.restUntil - Math.max(now, Date.now())) / 1000));
  const sets = completed(d, lib);
  const count = d.blocks.reduce((n, b) => n + b.rows.length, 0);
  const done = d.blocks.reduce((n, b) => n + b.rows.filter((r) => r.done).length, 0);
  const minutes = override ? num(override) : Math.max(1, Math.ceil(elapsed / 60));
  const distance = d.distance ? num(d.distance) : 0;
  const valid =
    sets &&
    sets.length <= 300 &&
    (d.cardio ? distance >= 0 && distance <= 2000 : done > 0) &&
    d.title.trim() &&
    d.date &&
    d.date <= getTodayString() &&
    Number.isInteger(minutes) &&
    minutes > 0 &&
    minutes <= 1440;
  function update(i: number, block: Block | null, until?: number) {
    const blocks = d.blocks.slice();
    if (block) blocks[i] = block;
    else blocks.splice(i, 1);
    if (until !== undefined) setRestDue(until || null);
    patch({ blocks, restUntil: until ?? d.restUntil });
  }
  function row(i: number, j: number, next: Partial<Row>) {
    const b = d.blocks[i],
      rows = b.rows.slice();
    rows[j] = { ...rows[j], ...next };
    if (next.done) window.Telegram?.WebApp?.HapticFeedback?.selectionChanged();
    update(
      i,
      { ...b, rows },
      next.done ? (b.rest && done + 1 < count ? Date.now() + b.rest * 1000 : 0) : undefined,
    );
  }
  function openPicker(i: number) {
    pick(i);
    search('');
    filter(i < 0 ? '' : muscle(lib.get(d.blocks[i].exercise)!));
    window.scrollTo(0, 0);
  }
  function add(e: Exercise) {
    const b = makeBlock(e);
    if (picker === -1) patch({ blocks: [...d.blocks, b] });
    else update(picker!, b);
    pick(null);
    requestAnimationFrame(() => document.getElementById('lift-' + e.id)?.scrollIntoView({ block: 'center' }));
  }
  if (picker !== null)
    return (
      <section className="gym-card gym-stack">
        <div className="gym-line">
          <h3>
            <Search />
            Упражнения
          </h3>
          <button className="gym-icon" aria-label="Закрыть поиск" onClick={back}>
            <X />
          </button>
        </div>
        <input
          type="search"
          placeholder="Поиск по названию"
          value={query}
          onChange={(ev) => search(ev.target.value)}
        />
        <Choice aria-label="Группа мышц" value={group} onChange={(ev) => filter(ev.target.value)}>
          <option value="">Все группы мышц</option>
          {[...new Set(data.exercises.map(muscle))].sort().map((m) => (
            <option key={m}>{m}</option>
          ))}
        </Choice>
        <div className="gym-results">
          {data.exercises
            .filter(
              (e) =>
                (!group || muscle(e) === group) &&
                e.name
                  .toLowerCase()
                  .replaceAll('ё', 'е')
                  .includes(query.toLowerCase().replaceAll('ё', 'е').trim()),
            )
            .map((e) => (
              <button
                key={e.id}
                className="gym-list"
                disabled={d.blocks.some((b) => b.exercise === e.id)}
                onClick={() => add(e)}
              >
                <span>
                  <b>{e.name}</b>
                  <small>
                    {muscle(e)} {e.last && !e.timed ? ' · ' + describe(e, e.last) : ''}
                  </small>
                </span>
                {d.blocks.some((b) => b.exercise === e.id) ? <Check /> : <Plus />}
              </button>
            ))}
        </div>
      </section>
    );
  const submit = () => {
    if (d.pending) return save(d.pending);
    if (valid && sets)
      save({
        id: d.id,
        title: d.title.trim(),
        date: d.date,
        minutes,
        distance,
        cardio: d.cardio,
        notes: d.notes,
        sets,
        plan: d.plan,
        day: d.day,
        bench: d.bench,
      });
  };
  return (
    <div className="gym-stack">
      <div className="gym-line">
        <button className="gym-quiet" onClick={back}>
          <ArrowLeft />
          {review && !d.pending && !d.cardio ? 'К подходам' : 'Свернуть'}
        </button>
        <b className="gym-chip">
          <Clock3 />
          {clock(elapsed)}
        </b>
      </div>
      <section className="gym-card gym-stack">
        <h3>
          <Dumbbell />
          {d.title || 'Тренировка'}
        </h3>
        {!d.cardio && (
          <>
            <div className="gym-line">
              <b>
                {done} из {count} подх.
              </b>
              <b>{sets ? fmt(volume(sets, lib)) + ' кг' : 'Проверь подходы'}</b>
            </div>
            <progress max={count || 1} value={done} />
          </>
        )}
        {!review && !d.cardio && (
          <small>Отмечай выполненные подходы галочкой. RIR — сколько повторов осталось в запасе.</small>
        )}
      </section>
      {!review && rest > 0 && (
        <div className="gym-rest gym-line">
          <b>
            <TimerReset />
            Отдых · {clock(rest)}
          </b>
          <button
            onClick={() => {
              const until = d.restUntil + 15000;
              setRestDue(until);
              patch({ restUntil: until });
            }}
          >
            +15 с
          </button>
          <button
            aria-label="Закончить отдых"
            onClick={() => {
              setRestDue(null);
              patch({ restUntil: 0 });
            }}
          >
            <X />
          </button>
        </div>
      )}
      {!review && (
        <>
          <div className="gym-grid">
            {d.blocks.map((b, i) => {
              const e = lib.get(b.exercise)!;
              const locked = b.rows.some((r) => r.done) || (d.bench && i === 0);
              const move = (dir: number) => {
                const a = d.blocks.slice();
                a.splice(i, 1);
                a.splice(i + dir, 0, b);
                patch({ blocks: a });
              };
              return (
                <section className="gym-card gym-stack" id={'lift-' + e.id} key={e.id}>
                  <div className="gym-line">
                    <span>
                      <small>
                        {muscle(e)}
                        {b.target ? ' · цель ' + b.target : ''}
                      </small>
                      <b>{e.name}</b>
                    </span>
                    <div className="gym-tools">
                      {!d.bench && i > 0 && (
                        <button aria-label="Поднять упражнение" onClick={() => move(-1)}>
                          <ChevronUp />
                        </button>
                      )}
                      {!d.bench && i < d.blocks.length - 1 && (
                        <button aria-label="Опустить упражнение" onClick={() => move(1)}>
                          <ChevronDown />
                        </button>
                      )}
                      {!locked && (
                        <>
                          <button aria-label="Заменить упражнение" onClick={() => openPicker(i)}>
                            <RefreshCw />
                          </button>
                          <button aria-label="Убрать упражнение" onClick={() => update(i, null)}>
                            <X />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {e.last && !e.timed && <small>Прошлый вес · {describe(e, e.last)}</small>}
                  <Technique e={e} />
                  {b.hint && (
                    <details className="gym-help">
                      <summary>Подсказка по плану</summary>
                      <p>{b.hint}</p>
                    </details>
                  )}
                  {e.equipment === 'barbell' && <Plates weight={num(b.rows[0].weight)} />}
                  <div className="gym-sets" data-timed={e.timed} data-no-swipe>
                    <div>
                      <small>№</small>
                      {!e.timed && <small>{e.assisted ? 'Помощь' : 'Кг'}</small>}
                      <small>{e.timed ? 'Секунды' : 'Повт.'}</small>
                      <small>RIR</small>
                      <span />
                    </div>
                    {b.rows.map((r, j) => (
                      <div key={j} className={r.done ? 'is-done' : ''}>
                        <b>{j + 1}</b>
                        {!e.timed && (
                          <input
                            aria-label={'Вес ' + (j + 1)}
                            inputMode="decimal"
                            value={r.weight}
                            onFocus={(ev) => ev.target.select()}
                            onChange={(ev) => row(i, j, { weight: ev.target.value })}
                          />
                        )}
                        <input
                          aria-label={(e.timed ? 'Секунды ' : 'Повторы ') + (j + 1)}
                          inputMode="numeric"
                          value={r.reps}
                          onFocus={(ev) => ev.target.select()}
                          onChange={(ev) => row(i, j, { reps: ev.target.value })}
                        />
                        <input
                          aria-label={'RIR ' + (j + 1)}
                          inputMode="decimal"
                          placeholder="–"
                          value={r.rir}
                          onFocus={(ev) => ev.target.select()}
                          onChange={(ev) => row(i, j, { rir: ev.target.value })}
                        />
                        <button
                          className="gym-icon"
                          aria-label={'Подход ' + (j + 1)}
                          aria-pressed={r.done}
                          onClick={() => row(i, j, { done: !r.done })}
                        >
                          {r.done ? <Check /> : <Circle />}
                        </button>
                      </div>
                    ))}
                  </div>
                  {!e.timed && !e.assisted && (
                    <NextSet block={b} apply={(index, next) => row(i, index, next)} />
                  )}
                  <div className="gym-line">
                    <div className="gym-tools">
                      <button
                        aria-label="Убрать подход"
                        disabled={b.rows.length === 1 || b.rows.at(-1)?.done}
                        onClick={() => update(i, { ...b, rows: b.rows.slice(0, -1) })}
                      >
                        <Minus />
                      </button>
                      <button
                        disabled={count >= 300}
                        onClick={() =>
                          update(i, { ...b, rows: [...b.rows, { ...b.rows.at(-1)!, done: false }] })
                        }
                      >
                        <Plus />
                        Подход
                      </button>
                    </div>
                    <Choice
                      aria-label="Отдых"
                      value={b.rest}
                      onChange={(ev) => update(i, { ...b, rest: Number(ev.target.value) })}
                    >
                      {[...new Set([0, 30, 45, 60, 90, 120, 150, 180, 240, 300, b.rest])].map((n) => (
                        <option key={n} value={n}>
                          {n ? 'Отдых ' + clock(n) : 'Без паузы'}
                        </option>
                      ))}
                    </Choice>
                  </div>
                </section>
              );
            })}
          </div>
          {!d.cardio && (
            <button className="gym-quiet" onClick={() => openPicker(-1)}>
              <Plus />
              Добавить упражнение
            </button>
          )}
          {!sets && <p role="alert">Проверь вес, повторы и RIR от 0 до 10 у отмеченных подходов.</p>}
          <button
            className="gym-cta"
            disabled={(!d.cardio && !done) || !sets || done > 300}
            onClick={() => {
              finish(true);
              window.scrollTo(0, 0);
            }}
          >
            Завершить тренировку
          </button>
        </>
      )}
      {review && (
        <section className="gym-card gym-stack">
          <h3>
            <Check />
            Итоги тренировки
          </h3>
          {!d.cardio && done < count && (
            <small>
              В журнал попадут только отмеченные подходы ({done} из {count}).
            </small>
          )}
          <fieldset className="gym-stack" disabled={!!d.pending || busy}>
            <label>
              Название
              <input maxLength={120} value={d.title} onChange={(ev) => patch({ title: ev.target.value })} />
            </label>
            <div className="gym-pair">
              <label>
                Дата
                <input
                  type="date"
                  disabled={d.bench}
                  max={getTodayString()}
                  value={d.date}
                  onChange={(ev) => patch({ date: ev.target.value })}
                />
              </label>
              <label>
                Минуты
                <input
                  inputMode="numeric"
                  aria-label="Минуты"
                  value={override}
                  placeholder={String(minutes)}
                  onChange={(ev) => {
                    duration(ev.target.value);
                    patch({ minutes: ev.target.value });
                  }}
                />
              </label>
            </div>
            {d.cardio && (
              <label>
                Расстояние, км
                <input
                  inputMode="decimal"
                  value={d.distance}
                  onChange={(ev) => patch({ distance: ev.target.value })}
                />
              </label>
            )}
            <textarea
              value={d.notes}
              placeholder="Как прошло? Заметки к тренировке"
              maxLength={2000}
              onChange={(ev) => patch({ notes: ev.target.value })}
            />
          </fieldset>
          {!valid && !d.pending && (
            <small>Проверь название, дату, длительность (1–1440 мин) и значения тренировки.</small>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="gym-cta" disabled={busy || (!valid && !d.pending)} onClick={submit}>
            {busy ? 'Сохраняем…' : d.pending ? 'Проверить и повторить' : 'Сохранить в дневник'}
          </button>
        </section>
      )}
      {!busy &&
        (discard ? (
          <section className="gym-card gym-stack">
            <b>Удалить черновик с этого устройства?</b>
            <div className="gym-line">
              <button className="gym-quiet" onClick={() => ask(false)}>
                Оставить
              </button>
              <button
                className="gym-quiet"
                onClick={() => {
                  setRestDue(null);
                  change(null);
                  close();
                }}
              >
                Удалить черновик
              </button>
            </div>
          </section>
        ) : (
          <button className="gym-drop" onClick={() => ask(true)}>
            <Trash2 />
            Удалить черновик
          </button>
        ))}
    </div>
  );
}
