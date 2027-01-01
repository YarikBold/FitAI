import { useState } from 'react';
import { BookOpen, ClipboardList, TrendingUp } from 'lucide-react';
import { getTodayString } from '../lib/storage';
import {
  trainingRequest,
  type Exercise,
  type Lift,
  type Row,
  type Block,
  num,
  fmt,
  makeBlock,
} from '../lib/training';

export function Technique({ e }: { e: Exercise }) {
  const [image, show] = useState('');
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  async function load() {
    if (image) {
      show('');
      return;
    }
    wait(true);
    fail(false);
    try {
      const reply = await trainingRequest({
        action: 'illustration',
        date: getTodayString(),
        exercise: e.id,
        static: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      if (!reply.image) throw Error();
      show(reply.image);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      <button className="gym-link" disabled={busy} onClick={load}>
        <BookOpen />
        {busy ? 'Загружаем…' : image ? 'Скрыть технику' : 'Техника движения'}
      </button>
      {image && <img className="gym-demo" src={'data:image/svg+xml;base64,' + image} alt={e.name} />}
      {failed && <small>Иллюстрация недоступна.</small>}
    </div>
  );
}
export function NextSet({
  block,
  apply,
}: {
  block: Block;
  apply: (idx: number, next: Partial<Row>) => void;
}) {
  const [busy, wait] = useState(false);
  const [hint, suggest] = useState<{ key: string; weight: number; reps: number }>();
  const [failed, fail] = useState(false);
  const index = block.rows.findIndex((r) => !r.done);
  const prev = block.rows[index - 1];
  if (!prev || !prev.rir || !(num(prev.weight) > 0) || !(num(prev.reps) > 0)) return null;
  const key = JSON.stringify([index, prev]);
  async function lookup() {
    wait(true);
    fail(false);
    try {
      const result = await trainingRequest({
        action: 'suggest',
        date: getTodayString(),
        exercise: block.exercise,
        weight: num(prev.weight),
        reps: num(prev.reps),
        rir: num(prev.rir),
        target: block.target || prev.reps,
      });
      if (!(result.weight > 0 && result.reps > 0)) throw Error();
      suggest({ key, ...result });
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gym-help">
      {hint?.key === key ? (
        <button
          className="gym-link"
          onClick={() => {
            apply(index, { weight: String(hint.weight), reps: String(hint.reps) });
            suggest(undefined);
          }}
        >
          Подставить {fmt(hint.weight)} кг × {hint.reps} в подход {index + 1}
        </button>
      ) : (
        <button className="gym-link" disabled={busy} onClick={lookup}>
          <TrendingUp />
          {busy ? 'Считаем…' : 'Рассчитать следующий подход'}
        </button>
      )}
      {failed && <small>Не удалось рассчитать. Укажи вес вручную.</small>}
    </div>
  );
}
export function QuickEntry({ lib, start }: { lib: Map<string, Exercise>; start: (blocks: Block[]) => void }) {
  const [text, edit] = useState('');
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  async function parse() {
    wait(true);
    fail(false);
    try {
      const { sets }: { sets: Lift[] } = await trainingRequest({
        action: 'parse',
        date: getTodayString(),
        text,
      });
      if (!sets?.length) throw Error();
      const blocks = [...new Set(sets.map((s) => s.exercise))].map((id) =>
        makeBlock(
          lib.get(id)!,
          undefined,
          sets.filter((r) => r.exercise === id),
        ),
      );
      start(blocks);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="gym-card">
      <summary className="gym-line">
        <h3>
          <ClipboardList />
          Ввести текстом
        </h3>
      </summary>
      <div className="gym-stack gym-pad">
        <textarea
          placeholder="Жим штанги лёжа 60x8 60x7"
          maxLength={1500}
          value={text}
          onChange={(ev) => edit(ev.target.value)}
        />
        <small>
          По одному упражнению на строку. В черновик попадут распознанные подходы с повторами. Проверь их
          перед сохранением.
        </small>
        <button className="gym-quiet" onClick={parse} disabled={!text.trim() || busy}>
          {busy ? 'Разбираем…' : 'Создать черновик'}
        </button>
        {failed && <small>Не удалось разобрать подходы. Проверь названия и повторы.</small>}
      </div>
    </details>
  );
}
