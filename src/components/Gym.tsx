import { ProgramEditor } from './ProgramEditor';
import { Choice } from './Choice';
import { Technique, QuickEntry } from './GymTools';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  ChartNoAxesCombined,
  ChevronRight,
  Dumbbell,
  Flame,
  History,
  Play,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trophy,
  Weight,
} from 'lucide-react';
import { getTodayString, safeLocalStorage } from '../lib/storage';
import { setRestDue } from '../lib/telegram';
import { useTelegramBack } from '../lib/miniApp';
import {
  describe,
  fmt,
  makeBlock,
  muscle,
  personal,
  rank,
  shortDate,
  trainingRequest,
  volume,
  type Draft,
  type Plan,
  type GymData,
  type Session,
} from '../lib/training';
import { GymHistory, GymProgress } from './GymProgress';
import { GymSession } from './GymSession';
import '../gym.css';

function Barbell() {
  return (
    <svg className="gym-art" viewBox="0 0 170 150" fill="none" aria-hidden="true">
      <g stroke="#c3ffdc" opacity=".19">
        {[42, 57, 72, 87].map((n) => (
          <circle key={n} cx="93" cy="73" r={n} />
        ))}
      </g>
      <g transform="rotate(-32 85 75)">
        <rect x="11" y="69" width="154" height="13" rx="5" fill="#93b9aa" />
        <path d="M15 72h146" stroke="#e1fff1" strokeWidth="4" />
        {[false, true].map((f) => (
          <g key={String(f)} transform={f ? 'translate(175 0) scale(-1 1)' : ''}>
            <rect x="26" y="48" width="15" height="57" rx="6" fill="#ff864b" />
            <rect x="26" y="48" width="8" height="54" rx="4" fill="#ffc19e" />
            <rect x="39" y="35" width="23" height="82" rx="9" fill="#0c382d" />
            <rect x="39" y="33" width="17" height="81" rx="8" fill="#c1f7d8" />
            <rect x="52" y="35" width="10" height="79" rx="5" fill="#51ae87" />
            <path d="M44 45v42" stroke="#f2fff8" strokeWidth="3" strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
}
const tabs = [
  ['Зал', Dumbbell],
  ['Динамика', ChartNoAxesCombined],
  ['Журнал', History],
  ['ИИ-план', Sparkles],
] as const;
type Props = {
  uid: string;
  date: string;
  linked: boolean;
  refresh: () => Promise<void>;
  choose: (d: string) => void;
  children: ReactNode;
  source: ReactNode;
};
export function Gym(props: Props) {
  if (!props.linked)
    return (
      <div className="fit-schedule">
        {props.source}
        {props.children}
      </div>
    );
  return <LinkedGym {...props} />;
}
function LinkedGym({ uid, date, refresh, choose, source, children }: Props) {
  const key = 'fitai_training_v1_' + uid;
  const [draft, setDraft] = useState<Draft | null>(() => {
    try {
      const item = JSON.parse(safeLocalStorage.getItem(key) || 'null');
      return item?.id && Array.isArray(item.blocks) ? item : null;
    } catch {
      return null;
    }
  });
  const [volatile, warn] = useState(false);
  const [data, setData] = useState<GymData>();
  const [failed, fail] = useState(false);
  const [page, tab] = useState(0);
  const [open, workout] = useState(false);
  const [busy, saving] = useState(false);
  const [error, setError] = useState('');
  const [result, confirm] = useState('');
  const [revision, reload] = useState(0);
  const [editor, edit] = useState<{ plan?: Plan; initial: number; ai: boolean }>();
  const [message, notice] = useState('');
  const [selected, planId] = useState('');
  const [index, day] = useState(0);
  const [light, lighten] = useState(false);
  const [exercise, graph] = useState('');
  const alive = useRef(true);
  const sending = useRef(false);
  const month = date.slice(0, 7);
  const today = getTodayString();
  const [loading, wait] = useState(false);
  const change = (d: Draft | null) => {
    if (d) {
      const value = JSON.stringify(d);
      safeLocalStorage.setItem(key, value);
      try {
        warn(localStorage.getItem(key) !== value);
      } catch {
        warn(true);
      }
    } else {
      safeLocalStorage.removeItem(key);
      warn(false);
    }
    setDraft(d);
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    wait(true);
    trainingRequest({ action: 'load', date: month + '-01' })
      .then((d) => {
        if (!active) return;
        if (!Array.isArray(d.exercises) || !Array.isArray(d.sessions) || !Array.isArray(d.plans))
          throw Error();
        setData(d);
        fail(false);
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [month, revision]);
  useEffect(() => {
    const reloadWhenVisible = () => {
      if (!document.hidden && !sending.current) reload((v) => v + 1);
    };
    document.addEventListener('visibilitychange', reloadWhenVisible);
    window.addEventListener('online', reloadWhenVisible);
    return () => {
      document.removeEventListener('visibilitychange', reloadWhenVisible);
      window.removeEventListener('online', reloadWhenVisible);
    };
  }, []);
  const navigate = (n: number, id = '') => {
    graph(id);
    tab(n);
    window.scrollTo(0, 0);
  };
  useTelegramBack(page !== 0 && !open, () => navigate(0));
  const lib = new Map(data?.exercises.map((e) => [e.id, e]));
  const plan =
    data?.plans.find((p) => p.id === selected) || data?.plans.find((p) => p.active) || data?.plans[0];
  const days = [...new Set(plan?.entries.map((e) => e.day))].sort((a, b) => a - b);
  const dow = new Date(date + 'T12:00:00').getDay() || 7;
  const last = data?.sessions.find((l) => l.plan === plan?.id && l.day);
  const next = days[(days.indexOf(last?.day || 0) + 1) % days.length];
  const current = (days.includes(index) ? index : 0) || days[plan?.schedule?.indexOf(dow) ?? -1] || next;
  const entries =
    plan?.entries
      .filter((r) => r.day === current && lib.has(r.exercise))
      .map((r) => (light ? { ...r, sets: Math.max(1, r.sets - 1) } : r)) || [];
  const focus = [...new Set(entries.map((r) => muscle(lib.get(r.exercise)!)))]
    .slice(0, 2)
    .join(' и ')
    .toLowerCase();
  const title = focus ? focus[0].toUpperCase() + focus.slice(1) : 'Свободная тренировка';
  const start = (attrs: Partial<Draft>) => {
    if (draft || date > today || !alive.current) return;
    const existing = safeLocalStorage.getItem(key);
    if (existing) {
      try {
        const saved = JSON.parse(existing);
        if (saved?.id && Array.isArray(saved.blocks)) {
          setDraft(saved);
          navigate(0);
          return;
        }
      } catch {
        /* Ignore an unreadable draft when explicitly starting a new session. */
      }
    }
    change({
      id: 'fitai-' + crypto.randomUUID(),
      date,
      title,
      started: Date.now(),
      minutes: '',
      notes: '',
      restUntil: 0,
      cardio: false,
      distance: '',
      blocks: [],
      ...attrs,
    });
    confirm('');
    setError('');
    workout(true);
    navigate(0);
  };
  const repeat = (l: Session) =>
    start({
      title: l.title.slice(0, 120),
      plan: data?.plans.some((p) => p.id === l.plan && p.entries.some((e) => e.day === l.day))
        ? l.plan
        : undefined,
      day: l.day || undefined,
      cardio: l.cardio,
      distance: l.distance ? String(l.distance) : '',
      blocks: [...new Set(l.sets.map((r) => r.exercise))].map((id) =>
        makeBlock(
          lib.get(id)!,
          undefined,
          l.sets.filter((r) => r.exercise === id),
        ),
      ),
    });
  const save = async (s: Session & { bench?: boolean }) => {
    if (sending.current || !draft || !data) return;
    sending.current = true;
    saving(true);
    setError('');
    change({ ...draft, pending: s, minutes: String(s.minutes), restUntil: 0 });
    setRestDue(null);
    try {
      const reply = await trainingRequest({ action: 'finish', ...s });
      if (reply.saved !== s.id) throw Error();
      if (safeLocalStorage.getItem(key) && JSON.parse(safeLocalStorage.getItem(key)!).id === s.id)
        safeLocalStorage.removeItem(key);
      void refresh();
      if (!alive.current) return;
      const records = [...new Set(s.sets.map((r) => r.exercise))].filter((id) => {
        const e = lib.get(id)!,
          prior = personal(e, data);
        return (
          prior &&
          s.sets.some(
            (r) =>
              r.exercise === id &&
              (rank(e, r) > rank(e, prior) || (rank(e, r) === rank(e, prior) && r.reps > prior.reps)),
          )
        );
      });
      confirm(
        'Сохранено · ' +
          s.minutes +
          ' мин' +
          (s.cardio ? ' · ' + fmt(s.distance) + ' км' : ' · ' + fmt(volume(s.sets, lib)) + ' кг') +
          (records.length ? ' · Новый рекорд — ' + records.map((id) => lib.get(id)?.name).join(', ') : ''),
      );
      setDraft(null);
      workout(false);
      navigate(0);
      reload((v) => v + 1);
    } catch (err) {
      const status = (err as { status: number }).status;
      if (status === 400 || status === 409) change({ ...draft, pending: undefined });
      setError(
        status === 400
          ? 'Проверь данные подходов и дату.'
          : status === 409
            ? 'История изменилась. Проверь журнал перед повторной отправкой.'
            : 'Нет подтверждения от сервера. Черновик сохранён. Можно повторить отправку.',
      );
      if (status === 409) reload((v) => v + 1);
    } finally {
      sending.current = false;
      saving(false);
    }
  };
  const recent =
    data?.sessions.filter((s) => s.date <= today && Date.parse(today) - Date.parse(s.date) < 7 * 86400000) ||
    [];
  const cycle = data?.bench;
  const slot = cycle?.days.find((s) => s.date === date);
  const ready = draft?.blocks.every((b) => lib.has(b.exercise));
  return (
    <>
      <div className="gym gym-stack">
        {editor && data && (
          <ProgramEditor
            {...editor}
            library={lib}
            close={() => {
              edit(undefined);
              reload((v) => v + 1);
            }}
            saved={(id, plans, n) => {
              setData({ ...data, plans });
              planId(id);
              day(n);
              lighten(false);
              edit(undefined);
              notice('Программа сохранена в FitAI и Antigravity');
              navigate(0);
              reload((v) => v + 1);
            }}
          />
        )}
        {!open && (
          <div className="gym-switch gym-tabs">
            {tabs.map(([name, Icon], i) => (
              <button key={name} onClick={() => navigate(i)} aria-pressed={page === i}>
                <Icon />
                {name}
              </button>
            ))}
          </div>
        )}
        {failed && (
          <button className="gym-quiet" onClick={() => reload((v) => v + 1)}>
            <RefreshCw />
            Не удалось обновить зал. Повторить
          </button>
        )}
        {volatile && (
          <p role="alert">Черновик доступен до закрытия приложения. Не закрывай FitAI до сохранения.</p>
        )}
        {page !== 3 && !data && !failed && (
          <div className="gym-card gym-loading" role="status">
            Загружаем тренировки…
          </div>
        )}
        {data && (
          <div key={open ? 'active' : page} className="gym-view gym-stack">
            {draft && open && ready ? (
              <GymSession
                {...{ draft, change, lib, data, busy, error, save }}
                close={() => {
                  workout(false);
                  window.scrollTo(0, 0);
                }}
              />
            ) : (
              <>
                {page === 0 && (
                  <>
                    {message && (
                      <button className="gym-quiet" onClick={() => notice('')}>
                        <Check />
                        {message}
                      </button>
                    )}
                    {result && (
                      <button className="gym-quiet" onClick={() => navigate(2)}>
                        <Trophy />
                        {result}
                        <ChevronRight />
                      </button>
                    )}
                    {draft && (
                      <section className="gym-card gym-stack">
                        <small>Черновик · {shortDate(draft.date)}</small>
                        <h3>{draft.title}</h3>
                        {ready ? (
                          <button
                            className="gym-cta"
                            disabled={busy}
                            onClick={() => {
                              workout(true);
                              window.scrollTo(0, 0);
                            }}
                          >
                            <Play />
                            Продолжить тренировку
                          </button>
                        ) : (
                          <p>Для продолжения обнови список упражнений.</p>
                        )}
                      </section>
                    )}
                    <div className="gym-grid">
                      <div className="gym-stack">
                        <section className="gym-hero gym-stack">
                          <Barbell />
                          <div className="gym-kicker">
                            <Activity />
                            Antigravity
                          </div>
                          <div className="gym-headline">
                            <h2>{title}</h2>
                            <p>
                              {entries.length
                                ? 'День ' +
                                  current +
                                  ' · ' +
                                  entries.length +
                                  ' упр. · ' +
                                  entries.reduce((a, b) => a + b.sets, 0) +
                                  ' подх.'
                                : 'Собери свою программу'}
                            </p>
                          </div>
                          {!draft && entries.length > 0 && (
                            <button
                              className="gym-light"
                              aria-pressed={light}
                              onClick={() => lighten(!light)}
                            >
                              {light ? <Check /> : <Activity />}
                              {light ? 'Облегчённая · на подход меньше' : 'Уменьшить число подходов'}
                            </button>
                          )}
                          {!draft && (
                            <button
                              className="gym-cta"
                              disabled={date > today}
                              onClick={() =>
                                start({
                                  plan: plan?.id,
                                  day: current,
                                  blocks: entries.map((r) => makeBlock(lib.get(r.exercise)!, r)),
                                })
                              }
                            >
                              <Play fill="currentColor" />
                              {date > today ? 'Будущий день' : 'Начать тренировку'}
                              <ArrowRight />
                            </button>
                          )}
                        </section>
                        <div className="gym-pair">
                          <button className="gym-quiet" onClick={() => edit({ initial: 1, ai: false })}>
                            <Plus />
                            Программа
                          </button>
                          <button
                            className="gym-quiet"
                            disabled={!plan}
                            onClick={() => edit({ plan, initial: current, ai: false })}
                          >
                            <Pencil />
                            Редактировать
                          </button>
                        </div>
                        {!draft && date <= today && (
                          <div className="gym-pair">
                            <button
                              className="gym-quiet"
                              onClick={() => start({ title: 'Свободная тренировка' })}
                            >
                              <Plus />
                              Свободная
                            </button>
                            <button
                              className="gym-quiet"
                              onClick={() => start({ title: 'Кардио', cardio: true })}
                            >
                              <Flame />
                              Кардио
                            </button>
                          </div>
                        )}
                        {!draft && date <= today && (
                          <QuickEntry
                            lib={lib}
                            start={(blocks) => start({ title: 'Силовая тренировка', blocks })}
                          />
                        )}
                        <button className="gym-card gym-week" onClick={() => navigate(1)}>
                          <div className="gym-line">
                            <h3>
                              <ChartNoAxesCombined />
                              За 7 дней
                            </h3>
                            <ChevronRight />
                          </div>
                          <div>
                            {[
                              [recent.length, 'тренировок'],
                              [recent.reduce((n, l) => n + l.minutes, 0), 'минут'],
                              [
                                fmt(
                                  volume(
                                    recent.flatMap((l) => l.sets),
                                    lib,
                                  ),
                                ),
                                'кг объёма',
                              ],
                            ].map(([n, label]) => (
                              <span key={label}>
                                <b>{n}</b>
                                <small>{label}</small>
                              </span>
                            ))}
                          </div>
                        </button>
                        {cycle && lib.has(cycle.exercise) && (
                          <details className="gym-card">
                            <summary className="gym-line">
                              <h3>
                                <Weight />
                                Цикл жима
                              </h3>
                              <b>{fmt(cycle.base)} кг</b>
                            </summary>
                            <small>Базовый максимум · {shortDate(date)}</small>
                            {cycle.days.map((s) => (
                              <div key={s.date} className="gym-list">
                                <span>
                                  <small>
                                    {shortDate(s.date)} · {s.title}
                                    {s.amrap ? ' · AMRAP' : ''}
                                  </small>
                                  <b>
                                    {s.weight} кг · {s.sets} × {s.reps}
                                  </b>
                                </span>
                                {s.logged ? (
                                  <Check />
                                ) : (
                                  s.date <= today &&
                                  !draft && (
                                    <button
                                      className="gym-icon"
                                      aria-label={'Начать жим ' + s.date}
                                      onClick={() =>
                                        start({
                                          date: s.date,
                                          title: s.title,
                                          bench: true,
                                          blocks: [
                                            makeBlock(
                                              lib.get(cycle.exercise)!,
                                              undefined,
                                              Array.from({ length: s.sets }, () => ({
                                                exercise: cycle.exercise,
                                                weight: s.weight,
                                                reps: s.reps,
                                                rir: null,
                                              })),
                                            ),
                                          ],
                                        })
                                      }
                                    >
                                      <Play />
                                    </button>
                                  )
                                )}
                              </div>
                            ))}
                            {!slot && <small>Выбери день жима из списка.</small>}
                          </details>
                        )}
                      </div>
                      {plan && (
                        <section className="gym-card gym-stack">
                          <div className="gym-line">
                            <h3>
                              <Dumbbell />
                              Программа
                            </h3>
                            <button
                              className="gym-icon"
                              aria-label="Обновить зал"
                              disabled={loading}
                              onClick={() => reload((v) => v + 1)}
                            >
                              <RefreshCw className={loading ? 'animate-spin' : ''} />
                            </button>
                          </div>
                          <Choice
                            aria-label="Программа"
                            value={plan.id}
                            onChange={(ev) => {
                              planId(ev.target.value);
                              day(0);
                            }}
                          >
                            {data.plans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </Choice>
                          <button
                            className="pe-ai"
                            onClick={() => edit({ plan, initial: current, ai: true })}
                          >
                            <Sparkles />
                            Настроить день с ИИ
                            <ChevronRight />
                          </button>
                          <div className="gym-switch pe-switch" data-no-swipe>
                            {days.map((n) => (
                              <button key={n} aria-pressed={n === current} onClick={() => day(n)}>
                                День {n}
                              </button>
                            ))}
                          </div>
                          <div>
                            {entries.map((r, i) => {
                              const e = lib.get(r.exercise)!;
                              return (
                                <details className="gym-ex" key={e.id}>
                                  <summary className="gym-list">
                                    <i>{i + 1}</i>
                                    <span>
                                      <b>{e.name}</b>
                                      <small>
                                        {r.sets} × {r.target}
                                        {r.optional ? ' · по желанию' : ''}
                                      </small>
                                    </span>
                                    {(r.weight != null || e.last) && !e.timed && (
                                      <strong>
                                        {e.assisted ? '−' : ''}
                                        {fmt(r.weight ?? e.last?.weight ?? 0)} кг
                                      </strong>
                                    )}
                                  </summary>
                                  <div className="gym-help">
                                    <p>
                                      Отдых {r.rest} с{r.rir ? ' · RIR ' + r.rir : ''}
                                    </p>
                                    {r.hint && <p>{r.hint}</p>}
                                    <Technique e={e} />
                                    {e.last && !e.timed && (
                                      <button onClick={() => navigate(1, e.id)}>
                                        Прошлый подход · {describe(e, e.last)} →
                                      </button>
                                    )}
                                  </div>
                                </details>
                              );
                            })}
                          </div>
                        </section>
                      )}
                    </div>
                  </>
                )}
                {page === 1 && <GymProgress {...{ data, lib }} initial={exercise} />}
                {page === 2 && (
                  <GymHistory {...{ data, lib, choose, repeat }} disabled={!!draft || date > today} />
                )}
              </>
            )}
          </div>
        )}
      </div>
      {page === 3 && (
        <>
          <div className="gym">
            <button
              className="pe-ai"
              disabled={!plan}
              onClick={() => edit({ plan, initial: current, ai: true })}
            >
              <Sparkles />
              Изменить день Antigravity
              <ChevronRight />
            </button>
          </div>
          <div className="fit-schedule">{children}</div>
        </>
      )}
      {page === 0 && !open && source}
    </>
  );
}
