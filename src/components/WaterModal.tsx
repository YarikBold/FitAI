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
  onUpdateWater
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
      <div className="bg-white w-full max-w-sm rounded-t-[32px] sm:rounded-3xl p-5 shadow-2xl border border-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Droplets className="w-4 h-4 fill-sky-200 stroke-sky-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Учет воды</h2>
              <p className="text-[10px] text-slate-500">Регулировка дневного объема</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Counter Display */}
        <div className="bg-sky-50/70 p-4 rounded-2xl border border-sky-100 flex flex-col items-center justify-center my-2 text-center relative overflow-hidden">
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 mb-1">
            Выпито за день
          </span>

          <div className="flex items-baseline gap-1 my-1">
            <input
              type="number"
              value={amount === 0 ? '' : amount}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
              placeholder="0"
              className="text-4xl font-extrabold text-sky-900 bg-transparent text-center w-36 border-b-2 border-sky-300 focus:border-sky-600 focus:outline-none"
            />
            <span className="text-base font-bold text-sky-600">мл</span>
          </div>

          <p className="text-xs font-semibold text-slate-500 mt-1">
            Цель: <span className="text-sky-700 font-bold">{waterTargetMl} мл</span> ({percent}%)
          </p>

          {/* Progress bar */}
          <div className="w-full bg-sky-100 h-2 rounded-full overflow-hidden mt-3">
            <div
              className="bg-sky-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Quick Add / Subtract Controls */}
        <div className="space-y-2 my-4">
          <span className="text-[11px] font-bold text-slate-600">Быстрое изменение:</span>
          
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleQuickAdd(-250)}
              className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <Minus className="w-3.5 h-3.5" /> 250
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(-100)}
              className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
            >
              <Minus className="w-3.5 h-3.5" /> 100
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(100)}
              className="py-2.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-xl text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-transform"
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
              className="py-2 bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" /> 500 мл (Бутылка)
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="py-2 bg-rose-50 border border-rose-100 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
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
