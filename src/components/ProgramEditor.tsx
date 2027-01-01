import { useRef, useState, useEffect } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronRight,
  Cloud,
  Copy,
  Dumbbell,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getTodayString } from '../lib/storage';
import { useTelegramBack } from '../lib/miniApp';
import { fmt, muscle, num, trainingRequest, type Plan, type Exercise, type Entry } from '../lib/training';
import { Choice } from './Choice';
import '../program.css';

const week = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
type Line = { exercise: string; sets: string; target: string; weight: string; rest: string; unit: string };
type WorkoutDay = { dow: number; items: Line[] };
type Props = {
  plan?: Plan;
  initial: number;
  library: Map<string, Exercise>;
  close: () => void;
  saved: (id: string, plans: Plan[], day: number) => void;
  ai: boolean;
};
function line(e: Exercise, r?: Entry): Line {
  const target = r?.target || (e.timed ? '30 сек' : '8–12');
  return {
    exercise: e.id,
    sets: String(r?.sets ?? 3),
    target: target.split(' ')[0],
    unit: e.timed ? (target.includes('мин') ? 'мин' : 'сек') : '',
    weight: r?.weight == null ? '' : String(r.weight),
    rest: String(r?.rest ?? 90),
  };
}
function initialize(plan: Plan | undefined, library: Map<string, Exercise>): WorkoutDay[] {
  if (!plan) return [{ dow: new Date().getDay() || 7, items: [] }];
  const days = [...new Set(plan.entries.map((r) => r.day))].sort((a, b) => a - b);
  const schedule =
    plan.schedule.length === days.length
      ? plan.schedule.map((d) => d || 7)
      : days.map((_, i) => Math.floor((i * 7) / days.length) + 1);
  return days.map((d, i) => ({
    dow: schedule[i],
    items: plan.entries.filter((r) => r.day === d).map((r) => line(library.get(r.exercise)!, r)),
  }));
}
export function ProgramEditor({ plan, initial, library, close, saved, ai }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = panel.current!;
    el.showModal();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      el.close();
      document.documentElement.style.overflow = overflow;
    };
  }, []);
  const [id, setId] = useState(() => plan?.id || 'program-' + crypto.randomUUID());
  const [name, rename] = useState(plan?.name || '');
  const [activate, activatePlan] = useState(!plan || plan.active);
  const [days, update] = useState(() => initialize(plan, library));
  const [index, focus] = useState(initial > 0 && initial <= days.length ? initial - 1 : 0);
  const [busy, wait] = useState('');
  const [error, fail] = useState('');
  const [conflict, stale] = useState(false);
  const [preferences, describe] = useState('');
  const [preview, propose] = useState<Line[]>();
  const [showAi, expand] = useState(ai);
  const [discard, ask] = useState(false);
  const [dirty, touched] = useState(false);
  const [remove, confirm] = useState(false);
  const request = useRef(false);
  useEffect(() => {
    if (error) panel.current?.querySelector('[role=alert]')?.scrollIntoView({ block: 'center' });
  }, [error]);
  const day = days[index];
  const exercises = [...library.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const available = exercises.filter((e) => !day.items.some((r) => r.exercise === e.id));
  const free = week.map((_, i) => i + 1).filter((d) => !days.some((row) => row.dow === d));
  const copy = id !== plan?.id;
  const exit = () => {
    if (busy) return;
    if (discard) ask(false);
    else if (remove) confirm(false);
    else if (preview) propose(undefined);
    else if (dirty) {
      ask(true);
      panel.current?.scrollTo(0, 0);
    } else close();
  };
  useTelegramBack(true, exit);
  function change(next: WorkoutDay[]) {
    update(next);
    touched(true);
    fail('');
    propose(undefined);
    confirm(false);
  }
  function patch(p: Partial<WorkoutDay>) {
    change(days.map((d, i) => (i === index ? { ...d, ...p } : d)));
  }
  function items(rows: Line[]) {
    patch({ items: rows });
  }
  function edit(i: number, p: Partial<Line>) {
    items(day.items.map((row, j) => (j === i ? { ...row, ...p } : row)));
  }
  function move(i: number, to: number) {
    const rows = day.items.slice();
    rows.splice(to, 0, rows.splice(i, 1)[0]);
    items(rows);
  }
  function select(i: number) {
    focus(i);
    fail('');
    confirm(false);
    propose(undefined);
  }
  function duplicate() {
    setId('program-' + crypto.randomUUID());
    rename((name.slice(0, 70) + ' · копия').trim());
    activatePlan(false);
    stale(false);
    fail('');
    touched(true);
  }
  const target = (r: Line) => r.target.trim() + (r.unit ? ' ' + r.unit : '');
  async function adapt() {
    if (!preferences.trim() || request.current) return;
    request.current = true;
    wait('ai');
    fail('');
    propose(undefined);
    try {
      const { proposal }: { proposal: Entry[] } = await trainingRequest({
        action: 'adapt',
        date: getTodayString(),
        preferences: preferences.trim(),
        entries: day.items.map((r) => ({ exercise: r.exercise, sets: num(r.sets), target: target(r) })),
      });
      if (!proposal.length) throw Error();
      propose(
        proposal.map((r) => ({
          ...line(library.get(r.exercise)!, r),
          weight: day.items.find((old) => old.exercise === r.exercise)?.weight || '',
        })),
      );
    } catch {
      fail('Не удалось получить вариант от ИИ. Проверь подходы и повтори запрос. Программа не изменилась.');
    } finally {
      request.current = false;
      wait('');
    }
  }
  async function save() {
    if (request.current) return;
    if (!name.trim() || /[<>"'\u0000-\u001f]/.test(name))
      return fail('Укажи название без кавычек и угловых скобок.');
    const entries = [];
    for (const [i, d] of days.entries()) {
      if (!d.items.length) {
        focus(i);
        return fail('Добавь упражнение на день ' + (i + 1) + '.');
      }
      for (const r of d.items) {
        const sets = num(r.sets),
          weight = r.weight.trim() ? num(r.weight) : null,
          rest = num(r.rest);
        const [lo, hi = lo] = r.target.trim().split(/[-–]/).map(Number);
        if (!(
          Number.isInteger(sets) &&
          sets >= 1 &&
          sets <= 15 &&
          Number.isInteger(rest) &&
          rest >= 0 &&
          rest <= 900 &&
          (weight === null || (weight >= 0 && weight <= 2000)) &&
          /^[1-9]\d{0,3}(?:[-–][1-9]\d{0,3})?$/.test(r.target.trim()) &&
          lo <= hi &&
          !(r.unit === 'мин' && hi > 1440)
        )) {
          focus(i);
          return fail(
            'День ' +
              (i + 1) +
              ' · ' +
              library.get(r.exercise)?.name +
              '. Проверь подходы (1–15), цель (например 8–12), вес (0–2000) и отдых (0–900 с).',
          );
        }
        entries.push({ exercise: r.exercise, day: i + 1, sets, target: target(r), weight, rest });
      }
    }
    wait('save');
    fail('');
    request.current = true;
    try {
      const program = {
        id,
        name: name.trim(),
        revision: copy ? 0 : plan?.revision || 0,
        activate,
        schedule: days.map((d) => d.dow),
        entries,
      };
      const result = await trainingRequest({ action: 'program', date: getTodayString(), program });
      if (result.programId !== id || !result.plans?.some((p: Plan) => p.id === id)) throw Error();
      saved(id, result.plans, index + 1);
    } catch (err) {
      const code = (err as { status: number }).status;
      stale(code === 409);
      fail(
        code === 409
          ? 'Программа изменилась на другом устройстве. Сохрани свою версию как копию или открой редактор заново.'
          : code === 400
            ? 'Проверь дни, упражнения и числовые значения.'
            : 'Сервер не подтвердил сохранение. Попробуй ещё раз.',
      );
    } finally {
      request.current = false;
      wait('');
    }
  }
  return (
    <dialog
      className="pe-panel"
      aria-label="Программа тренировок"
      ref={panel}
      onCancel={(ev) => {
        ev.preventDefault();
        exit();
      }}
      data-no-swipe
    >
      <div className="gym-stack gym-editor">
        <div className="gym-line">
          <button className="gym-quiet" onClick={exit} disabled={!!busy}>
            <ArrowLeft />
            Назад
          </button>
          {!copy && (
            <button className="gym-quiet" disabled={!!busy} onClick={duplicate}>
              <Copy />
              Создать копию
            </button>
          )}
        </div>
        {discard && (
          <div className="gym-card gym-stack">
            <b>Закрыть без сохранения изменений?</b>
            <div className="gym-line">
              <button className="gym-quiet" onClick={() => ask(false)}>
                Продолжить
              </button>
              <button className="gym-quiet" onClick={close}>
                Закрыть
              </button>
            </div>
          </div>
        )}
        <fieldset className="gym-stack" disabled={!!busy || discard}>
          <section className="gym-card gym-stack">
            <h3>
              <CalendarDays />
              {copy ? 'Новая программа' : 'Редактор программы'}
            </h3>
            <input
              aria-label="Название программы"
              maxLength={80}
              placeholder="Например, Сила и выносливость"
              value={name}
              onChange={(ev) => {
                rename(ev.target.value);
                touched(true);
              }}
            />
            <div className="pe-days" data-no-swipe>
              {days.map((d, i) => (
                <button key={i} aria-pressed={i === index} onClick={() => select(i)}>
                  <small>День {i + 1}</small>
                  {week[d.dow - 1]}
                </button>
              ))}
              {!!free.length && (
                <button
                  aria-label="Добавить день"
                  onClick={() => {
                    change([...days, { dow: free[0], items: [] }]);
                    select(days.length);
                  }}
                >
                  <Plus />
                </button>
              )}
            </div>
            <div className="gym-line">
              <Choice
                aria-label="День недели"
                value={day.dow}
                onChange={(ev) => patch({ dow: Number(ev.target.value) })}
              >
                {['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'].map(
                  (n, i) => (
                    <option key={i} value={i + 1} disabled={day.dow !== i + 1 && !free.includes(i + 1)}>
                      {n}
                    </option>
                  ),
                )}
              </Choice>
              {days.length > 1 && (
                <button className="gym-icon" aria-label="Удалить день" onClick={() => confirm(true)}>
                  <Trash2 />
                </button>
              )}
            </div>
            {remove && (
              <div className="gym-line">
                <button className="gym-quiet" onClick={() => confirm(false)}>
                  Отмена
                </button>
                <button
                  className="gym-quiet"
                  onClick={() => {
                    change(days.filter((_, i) => i !== index));
                    select(0);
                  }}
                >
                  Убрать день {index + 1}
                </button>
              </div>
            )}
            <button
              className="pe-ai"
              aria-expanded={showAi}
              onClick={() => {
                expand(!showAi);
                propose(undefined);
              }}
            >
              <Sparkles />
              Настроить день с ИИ
              <ChevronRight />
            </button>
            {showAi && (
              <div className="gym-stack">
                <textarea
                  placeholder="Например, 40 минут дома, только гантели, без прыжков"
                  maxLength={600}
                  value={preferences}
                  onChange={(ev) => {
                    describe(ev.target.value);
                    propose(undefined);
                  }}
                />
                <small>
                  Gemini получит пожелания, упражнения и цели этого дня. Рабочие веса и история останутся в
                  FitAI.
                </small>
                <button className="gym-quiet" onClick={adapt} disabled={!preferences.trim()}>
                  {busy === 'ai' ? 'Готовим вариант…' : 'Предложить тренировку'}
                </button>
                {preview && (
                  <div className="pe-preview gym-stack">
                    <b>Вариант для дня {index + 1}</b>
                    {preview.map((r) => (
                      <div key={r.exercise} className="gym-line">
                        <span>{library.get(r.exercise)?.name}</span>
                        <b>
                          {r.sets} × {target(r)}
                        </b>
                      </div>
                    ))}
                    <div className="gym-line">
                      <button
                        aria-label="Отклонить вариант"
                        className="gym-icon"
                        onClick={() => propose(undefined)}
                      >
                        <X />
                      </button>
                      <button
                        className="gym-quiet"
                        onClick={() => {
                          items(preview);
                          expand(false);
                        }}
                      >
                        <Check />
                        Применить к дню
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
          <div className="gym-grid">
            {day.items.map((r, i) => {
              const e = library.get(r.exercise)!;
              return (
                <section className="gym-card gym-stack" key={index + '-' + e.id}>
                  <div className="gym-line">
                    <b className="gym-chip">
                      {i + 1} · {muscle(e)}
                    </b>
                    <div className="gym-tools">
                      <button aria-label="Переместить выше" disabled={!i} onClick={() => move(i, i - 1)}>
                        <ArrowUp />
                      </button>
                      <button
                        aria-label="Переместить ниже"
                        disabled={i === day.items.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <ArrowDown />
                      </button>
                      <button
                        aria-label="Удалить упражнение"
                        onClick={() => items(day.items.filter((_, j) => i !== j))}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                  <Choice
                    aria-label={'Упражнение ' + (i + 1)}
                    value={e.id}
                    onChange={(ev) => {
                      const x = library.get(ev.target.value)!;
                      const next = line(x);
                      edit(i, {
                        ...next,
                        sets: r.sets,
                        rest: r.rest,
                        target: e.timed === x.timed ? r.target : next.target,
                        unit: e.timed === x.timed ? r.unit : next.unit,
                      });
                    }}
                  >
                    {[e, ...available].map((x) => (
                      <option key={x.id} value={x.id} title={muscle(x)}>
                        {x.name}
                      </option>
                    ))}
                  </Choice>
                  <div className="gym-pair">
                    <label>
                      Подходы
                      <input
                        inputMode="numeric"
                        value={r.sets}
                        onChange={(ev) => edit(i, { sets: ev.target.value })}
                      />
                    </label>
                    <label>
                      {e.timed ? 'Время, ' + r.unit : 'Повторы'}
                      <input value={r.target} onChange={(ev) => edit(i, { target: ev.target.value })} />
                    </label>
                    {!e.timed && (
                      <label>
                        {e.assisted ? 'Помощь, кг' : 'Рабочий вес, кг'}
                        <input
                          inputMode="decimal"
                          placeholder={e.last ? fmt(e.last.weight) : 'Авто'}
                          value={r.weight}
                          onChange={(ev) => edit(i, { weight: ev.target.value })}
                        />
                      </label>
                    )}
                    <label>
                      Отдых, сек
                      <input
                        inputMode="numeric"
                        value={r.rest}
                        onChange={(ev) => edit(i, { rest: ev.target.value })}
                      />
                    </label>
                  </div>
                  {!e.timed && !r.weight && (
                    <small>Пустой вес — из последнего подхода. Для своего веса введи 0.</small>
                  )}
                </section>
              );
            })}
          </div>
          {!day.items.length && (
            <div className="gym-card gym-line">
              <Dumbbell />
              <span>Добавь упражнение или попроси ИИ собрать этот день.</span>
            </div>
          )}
          {day.items.length < 20 && available.length > 0 && (
            <Choice
              aria-label="Добавить упражнение"
              value=""
              onChange={(ev) => items([...day.items, line(library.get(ev.target.value)!)])}
            >
              <option value="" disabled>
                Добавить упражнение
              </option>
              {available.map((e) => (
                <option key={e.id} value={e.id} title={muscle(e)}>
                  {e.name}
                </option>
              ))}
            </Choice>
          )}
          <button
            className="gym-card gym-line pe-active"
            aria-pressed={activate}
            disabled={!copy && plan?.active}
            onClick={() => {
              activatePlan(!activate);
              touched(true);
            }}
          >
            <span>
              <b>Основная программа</b>
              <small>Откроется в FitAI и Antigravity</small>
            </span>
            <i>{activate && <Check />}</i>
          </button>
        </fieldset>
        {error && (
          <p role="alert" className="gym-card">
            {error}
          </p>
        )}
        {conflict && (
          <button className="gym-quiet" onClick={duplicate}>
            Сохранить как копию
          </button>
        )}
        <button className="gym-cta" disabled={!!busy || conflict || discard || !!preview} onClick={save}>
          <Cloud />
          {busy === 'save' ? 'Сохраняем…' : 'Сохранить программу'}
        </button>
      </div>
    </dialog>
  );
}
