import { useEffect, useState } from 'react';
import { ChevronDown, Play, RefreshCw } from 'lucide-react';
import { Choice } from './Choice';
import { Barbell } from './Gym';
import { getTodayString } from '../lib/storage';
import { fmt, makeBlock, shortDate, type GymData } from '../lib/training';
import { gymDay, readGymDraft, loadGym, type GymLaunch } from '../lib/gymDay';

interface Props {
  uid: string;
  date: string;
  onLaunch: (session: GymLaunch) => void;
}

export function GymLauncher({ uid, date, onLaunch }: Props) {
  const [data, setData] = useState<GymData>();
  const [failed, fail] = useState(false);
  const [revision, retry] = useState(0);
  const [selected, select] = useState('');
  const [index, day] = useState(0);
  const [expanded, expand] = useState(false);
  const [draft] = useState(() => readGymDraft(uid));
  const month = (draft?.date || date).slice(0, 7);
  useEffect(() => {
    let active = true;
    fail(false);
    loadGym(month)
      .then((d) => {
        if (active) setData(d);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [month, revision]);
  if (failed)
    return (
      <button className="activity-secondary" onClick={() => retry((i) => i + 1)}>
        <RefreshCw size={17} />
        Не удалось загрузить. Повторить
      </button>
    );
  if (!data)
    return (
      <div role="status" className="activity-loading">
        Загружаем Antigravity…
      </div>
    );

  const { lib, plan, days, current, entries, title } = gymDay(data, date, selected, index);
  const blocks = draft?.blocks || entries.map((r) => makeBlock(lib.get(r.exercise)!, r));
  const rows = blocks.flatMap((b) => b.rows);
  const missing =
    blocks.some((block) => !lib.has(block.exercise)) ||
    (!draft && plan?.entries.some((r) => r.day === current && !lib.has(r.exercise)));
  const future = !draft && date > getTodayString();
  const free = !draft && !entries.length;
  return (
    <section className="entry-fields gym-launch">
      {!draft && data.plans.length > 1 && (
        <Choice
          aria-label="Программа Antigravity"
          value={plan?.id}
          onChange={(e) => {
            select(e.target.value);
            day(0);
            expand(false);
          }}
        >
          {data.plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Choice>
      )}
      <div className="activity-cover">
        <Barbell />
        <small>{draft ? 'Черновик · ' + shortDate(draft.date) : free ? 'Antigravity' : plan?.name}</small>
        <h3>{draft?.title || title}</h3>
        <p>
          {draft
            ? `Подходы · ${rows.filter((r) => r.done).length} из ${rows.length}`
            : free
              ? 'Добавляйте упражнения по ходу занятия'
              : `День ${current} · Подходов ${rows.length}`}
        </p>
      </div>
      {!draft && days.length > 1 && (
        <div className="activity-days" data-no-swipe role="group" aria-label="Дни программы">
          {days.map((n) => (
            <button
              type="button"
              key={n}
              aria-pressed={current === n}
              onClick={() => {
                day(n);
                expand(false);
              }}
            >
              День {n}
            </button>
          ))}
        </div>
      )}
      {missing && <p role="alert">Часть упражнений недоступна. Проверьте программу в «Спорте».</p>}
      <button
        className="editor-action"
        type="button"
        disabled={future || missing}
        onClick={() =>
          onLaunch({
            data,
            action: draft
              ? { type: 'resume' }
              : {
                  type: 'start',
                  attrs: {
                    title,
                    plan: free ? undefined : plan?.id,
                    day: free ? undefined : current,
                    blocks,
                  },
                },
          })
        }
      >
        <Play size={17} fill="currentColor" />
        {draft
          ? 'Продолжить тренировку'
          : future
            ? 'Будущий день'
            : free
              ? 'Начать без программы'
              : 'Начать тренировку'}
      </button>
      {blocks.length > 0 && (
        <div className="activity-list">
          {blocks.slice(0, expanded ? undefined : 3).map((b, i) => {
            const exercise = lib.get(b.exercise);
            const first = b.rows[0];
            const weight = !exercise?.timed && Number(first?.weight?.replace(',', '.'));
            const target = b.target || first?.reps + (exercise?.timed ? ' с' : '');
            return (
              <div key={i} className="activity-row">
                <span>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  {exercise?.name || 'Упражнение недоступно'}
                  <small>
                    {draft
                      ? `Подходы · ${b.rows.filter((r) => r.done).length} из ${b.rows.length}`
                      : `${b.rows.length} × ${target}`}
                  </small>
                </div>
                {weight ? (
                  <b>
                    {exercise?.assisted ? '−' : ''}
                    {fmt(weight)} кг
                  </b>
                ) : null}
              </div>
            );
          })}
          {blocks.length > 3 && (
            <button
              type="button"
              className="activity-more"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              {expanded ? 'Свернуть' : 'Ещё ' + (blocks.length - 3)}
              <ChevronDown size={16} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
