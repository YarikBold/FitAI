import React, { useState } from 'react';
import { Scale, X, Check, TrendingDown, Trash2 } from 'lucide-react';
import { WeightLog } from '../types';
import { recentWeights } from '../lib/progress';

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

  // Recent 5 entries
  const recentHistory = recentWeights(weightHistory).slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Замер веса</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDate.split('-').reverse().join('.')}
              </p>
            </div>
          </div>
          <button
            aria-label="Закрыть замеры"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-sky-50/60 dark:bg-slate-800/80 p-4 rounded-2xl border border-sky-100 dark:border-slate-700/80 text-center">
            <label
              htmlFor="weight-value"
              className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider"
            >
              Вес за выбранный день (кг)
            </label>
            <div className="flex items-center justify-center gap-2 mt-2">
              <input
                id="weight-value"
                type="number"
                min="20.1"
                max="299.9"
                inputMode="decimal"
                step="0.1"
                value={weightVal}
                onChange={(e) => setDraft(e.target.value)}
                className="w-32 text-center text-3xl font-black text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded-2xl border border-sky-200 dark:border-sky-700/80 focus:outline-none focus:border-sky-500 shadow-sm"
                required
              />
              <span className="text-sm font-bold text-slate-500 dark:text-slate-400">кг</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs rounded-2xl shadow-md shadow-sky-500/20 flex items-center justify-center gap-1.5 active:scale-98 transition-transform"
          >
            <Check className="w-4 h-4" />
            <span>Сохранить замер</span>
          </button>
        </form>

        {/* Weight History List */}
        {recentHistory.length > 0 && (
          <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">История замеров</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                Последние записи
              </span>
            </div>

            <div className="space-y-1.5">
              {recentHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-100 dark:border-slate-700/80 flex items-center justify-between text-xs group"
                >
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    {item.date.split('-').reverse().join('.')}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">
                      {item.weight_kg} кг
                    </span>
                    {onDeleteWeight && (
                      <button
                        type="button"
                        onClick={() => onDeleteWeight(item.id)}
                        className="p-1 rounded-lg text-slate-300 dark:text-slate-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                        title="Удалить замер"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
