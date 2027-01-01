import { useMemo, useRef, useState } from 'react';
import { Scale, Minus, Plus, Check, Target, MoveHorizontal } from 'lucide-react';
import type { WeightLog } from '../types';
import { recentWeights } from '../lib/progress';
import { dragAxis } from '../lib/dragAxis';
import { deltaText, kg, parseWeight, weightDelta } from '../lib/weight';
import { DiaryEditor } from './DiaryEditor';
import { WeightPanel } from './WeightPanel';

interface WeightModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWeight: number;
  targetWeight?: number;
  selectedDate: string;
  weightHistory: WeightLog[];
  onSaveWeight: (weightKg: number) => void;
  onDeleteWeight?: (id: string) => void;
}

function WeightRuler({ weight, adjust }: { weight: number; adjust: (kg: number) => void }) {
  const drag = useRef<{ id: number; x: number; y: number; weight: number; moving: boolean } | null>(null);
  const tenths = Math.round(weight * 10);
  return (
    <div
      className="weight-ruler"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, weight, moving: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (!d.moving) {
          const axis = dragAxis(e.clientX - d.x, e.clientY - d.y);
          if (!axis) return;
          if (axis === 'vertical') {
            drag.current = null;
            return;
          }
          d.moving = true;
        }
        adjust(d.weight + Math.round((d.x - e.clientX) / 9) / 10);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    >
      {Array.from({ length: 53 }, (_, index) => {
        const offset = index - 26;
        const tick = tenths + offset;
        if (tick < 201 || tick > 2999) return null;
        return (
          <i
            key={tick}
            style={{ transform: 'translateX(' + offset * 9 + 'px)' }}
            data-size={tick % 10 === 0 ? 'large' : tick % 5 === 0 ? 'mid' : 'small'}
          >
            {tick % 10 === 0 && <span>{tick / 10}</span>}
          </i>
        );
      })}
      <b />
    </div>
  );
}

export function WeightModal({
  isOpen,
  onClose,
  currentWeight,
  targetWeight,
  selectedDate,
  weightHistory,
  onSaveWeight,
  onDeleteWeight,
}: WeightModalProps) {
  const [draft, setDraft] = useState<string>();
  const last = useMemo(
    () => recentWeights(weightHistory).find((w) => w.date <= selectedDate && Number.isFinite(w.weight_kg)),
    [weightHistory, selectedDate],
  );
  if (!isOpen) return null;
  const baseline = last?.weight_kg ?? currentWeight;
  const raw = draft ?? String(baseline);
  const value = parseWeight(raw);
  const weight = value ?? baseline;
  const adjust = (n: number) => setDraft(Math.min(299.9, Math.max(20.1, n)).toFixed(1));
  const diff = last ? weightDelta(weight, last.weight_kg) : 0;
  const hasTarget = Number.isFinite(targetWeight) && targetWeight > 0;
  return (
    <DiaryEditor
      title="Замер веса"
      subtitle={new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}
      icon={Scale}
      closeLabel="Закрыть замеры"
      onClose={onClose}
    >
      <form
        className="mass-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (value !== null) {
            onSaveWeight(value);
            onClose();
          }
        }}
      >
        <div className="weight-meter">
          <svg className="mass-contours" preserveAspectRatio="none" viewBox="0 0 360 172" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d={'M-45 0 Q20 14 27 59 T138 114 T283 67 T425 -8'}
                transform={'translate(0 ' + (i * 9 - 32) + ')'}
              />
            ))}
          </svg>
          <div className="mass-context">
            {last ? (
              <span>
                Прошлый замер · <b>{kg(last.weight_kg)} кг</b>
              </span>
            ) : (
              <span>Первый замер</span>
            )}
            {hasTarget && (
              <span>
                <Target size={14} /> Цель {kg(targetWeight)} кг
              </span>
            )}
          </div>
          <div className="weight-stepper">
            <button
              type="button"
              aria-label="Убавить 100 г"
              disabled={weight <= 20.1}
              onClick={() => adjust(weight - 0.1)}
            >
              <Minus size={22} />
            </button>
            <div className="mass-number">
              <input
                id="weight-value"
                aria-label="Вес за выбранный день (кг)"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={value === null}
                aria-describedby="mass-help"
                value={raw}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDraft(e.target.value)}
                style={{ width: Math.max(1.1, raw.length - (/[.,]/.test(raw) ? 0.4 : 0) + 0.2) + 'ch' }}
                required
              />
              <span>кг</span>
            </div>
            <button
              type="button"
              aria-label="Добавить 100 г"
              disabled={weight >= 299.9}
              onClick={() => adjust(weight + 0.1)}
            >
              <Plus size={22} />
            </button>
          </div>
          <WeightRuler weight={weight} adjust={adjust} />
          <div id="mass-help" data-invalid={value === null} aria-live="polite">
            {value === null ? (
              'Введите от 20,1 до 299,9 кг с шагом 0,1 кг'
            ) : diff !== 0 ? (
              <span key={Math.sign(diff)}>{deltaText(diff)} с прошлого замера</span>
            ) : (
              <>
                <MoveHorizontal size={15} /> Проведите по шкале или введите вес
              </>
            )}
          </div>
        </div>
        <button type="submit" className="editor-action" disabled={value === null}>
          <Check size={19} />
          Сохранить замер
        </button>
      </form>
      <WeightPanel weights={weightHistory} end={selectedDate} onDelete={onDeleteWeight} />
    </DiaryEditor>
  );
}
