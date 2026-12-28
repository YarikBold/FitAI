import React, { useState, useEffect } from 'react';
import { Droplets, Plus, Minus, RotateCcw, X, Check } from 'lucide-react';

interface WaterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWaterMl: number;
  waterTargetMl: number;
  onUpdateWater: (newAmountMl: number) => void;
}

export const WaterModal: React.FC<WaterModalProps> = ({
  isOpen,
  onClose,
  currentWaterMl,
  waterTargetMl,
  onUpdateWater,
}) => {
  const [amount, setAmount] = useState<number>(currentWaterMl);

  useEffect(() => {
    setAmount(currentWaterMl);
  }, [currentWaterMl, isOpen]);

  if (!isOpen) return null;

  const handleQuickAdd = (delta: number) => {
    setAmount((prev) => Math.max(0, prev + delta));
  };

  const handleSave = () => {
    onUpdateWater(amount);
    onClose();
  };

  const handleReset = () => {
    setAmount(0);
  };

  const percent = waterTargetMl > 0 ? Math.min(100, Math.round((amount / waterTargetMl) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Droplets className="w-4 h-4 fill-sky-200 dark:fill-sky-900/60 stroke-sky-600 dark:stroke-sky-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Учет воды</h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Регулировка дневного объема</p>
            </div>
          </div>
          <button
            aria-label="Закрыть учёт воды"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Counter Display */}
        <div className="bg-sky-50/70 dark:bg-slate-800/80 p-4 rounded-2xl border border-sky-100 dark:border-slate-700/80 flex flex-col items-center justify-center my-2 text-center relative overflow-hidden">
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-1">
            Выпито за день
          </span>

          <div className="flex items-baseline gap-1 my-1">
            <input
              type="number"
              value={amount === 0 ? '' : amount}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
              placeholder="0"
              className="text-4xl font-extrabold text-sky-900 dark:text-sky-200 bg-transparent text-center w-36 border-b-2 border-sky-300 dark:border-sky-500 focus:border-sky-600 dark:focus:border-sky-400 focus:outline-none placeholder-sky-300 dark:placeholder-slate-600"
            />
            <span className="text-base font-bold text-sky-600 dark:text-sky-400">мл</span>
          </div>

          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
            Цель: <span className="text-sky-700 dark:text-sky-300 font-bold">{waterTargetMl} мл</span> (
            {percent}%)
          </p>

          {/* Progress bar */}
          <div className="w-full bg-sky-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden mt-3">
            <div
              className="bg-sky-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Quick Add / Subtract Controls */}
        <div className="space-y-2 my-4">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Быстрое изменение:</span>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleQuickAdd(-250)}
              className="py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <Minus className="w-3.5 h-3.5" /> 250
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(-100)}
              className="py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <Minus className="w-3.5 h-3.5" /> 100
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(100)}
              className="py-2.5 bg-sky-100 dark:bg-sky-950/70 hover:bg-sky-200 dark:hover:bg-sky-900/80 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/80 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" /> 100
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(250)}
              className="py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 shadow-sm shadow-sky-500/20 active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" /> 250
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleQuickAdd(500)}
              className="py-2 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/80 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" /> 500 мл (Бутылка)
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="py-2 bg-rose-50 dark:bg-rose-950/50 border border-rose-100 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Сбросить на 0
            </button>
          </div>
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-sky-600/20 flex items-center justify-center gap-1.5 active:scale-98 transition-transform"
        >
          <Check className="w-4 h-4" />
          <span>Сохранить воду</span>
        </button>
      </div>
    </div>
  );
};
