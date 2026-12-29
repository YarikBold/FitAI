import { DiaryEditor } from './DiaryEditor';
import React, { useState } from 'react';
import { Scale, Minus, Plus, Check, Trash2 } from 'lucide-react';
import { WeightLog } from '../types';
import { recentWeights } from '../lib/progress';
import { dragAxis } from '../lib/dragAxis';

interface WeightModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWeight: number;
  selectedDate: string;
  weightHistory: WeightLog[];
  onSaveWeight: (weightKg: number) => void;
  onDeleteWeight?: (id: string) => void;
}

export const WeightModal: React.FC<WeightModalProps> = ({
  isOpen,
  onClose,
  currentWeight,
  selectedDate,
  weightHistory,
  onSaveWeight,
  onDeleteWeight,
}) => {
  const drag = React.useRef<{ id: number; x: number; y: number; weight: number; moving: boolean } | null>(
    null,
  );
  const [draft, setDraft] = useState<string>();

  if (!isOpen) return null;

  const weightVal =
    draft ?? String(weightHistory.find((w) => w.date === selectedDate)?.weight_kg ?? currentWeight);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(weightVal);
    if (!isNaN(val) && val > 20 && val < 300) {
      onSaveWeight(val);
      onClose();
    }
  };

  const weight = Number(weightVal) || currentWeight;
  const adjust = (kg: number) => setDraft(Math.min(299.9, Math.max(20.1, kg)).toFixed(1));
  const nearest = Math.round(weight);

  // Recent 5 entries
  const recentHistory = recentWeights(weightHistory).slice(0, 5);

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
      <form onSubmit={handleSubmit}>
        <div className="weight-meter">
          <div className="weight-stepper">
            <button
              type="button"
              aria-label="Убавить 100 г"
              disabled={weight <= 20.1}
              onClick={() => adjust(weight - 0.1)}
            >
              <Minus size={22} />
            </button>
            <div className="meter-value">
              <input
                id="weight-value"
                aria-label="Вес за выбранный день (кг)"
                type="number"
                min="20.1"
                max="299.9"
                inputMode="decimal"
                step="0.1"
                value={weightVal}
                onChange={(e) => setDraft(e.target.value)}
                style={{ width: Math.max(1, weightVal.length - (weightVal.includes('.') ? 0.48 : 0)) + 'ch' }}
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
            <div style={{ transform: `translateX(${(nearest - weight) * 90}px)` }}>
              {[-3, -2, -1, 0, 1, 2, 3].map((offset) => (
                <span key={offset} style={{ left: offset * 90 + 'px' }}>
                  {nearest + offset}
                </span>
              ))}
            </div>
          </div>
        </div>
        <button type="submit" className="editor-action">
          <Check size={19} />
          <span>Сохранить замер</span>
        </button>
      </form>
      {recentHistory.length > 0 && (
        <div className="weight-history">
          <h3>Последние замеры</h3>
          {recentHistory.map((item) => (
            <div key={item.id}>
              <span>{item.date.split('-').reverse().join('.')}</span>
              <strong>{item.weight_kg} кг</strong>
              {onDeleteWeight && (
                <button type="button" onClick={() => onDeleteWeight(item.id)} title="Удалить замер">
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </DiaryEditor>
  );
};
