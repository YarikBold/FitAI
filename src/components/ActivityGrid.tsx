import React, { useState, useEffect } from 'react';
import { Footprints, Droplets, Dumbbell, Plus } from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion } from 'motion/react';

interface ActivityGridProps {
  stepsCount: number;
  stepsTarget: number;
  onUpdateSteps: (newSteps: number) => void;
  waterMl: number;
  waterTargetMl: number;
  onAddWater: (amountMl: number) => void;
  onOpenWaterModal: () => void;
  burnedCalories: number;
  onOpenWorkoutModal: () => void;
  isFutureDate?: boolean;
}

// Custom hook to animate numeric changes smoothly (like counting up/down)
function useAnimatedNumber(targetValue: number, duration = 450): number {
  const [displayValue, setDisplayValue] = useState(targetValue);

  useEffect(() => {
    let animId: number;
    const startVal = displayValue;
    if (startVal === targetValue) return;

    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutCubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (targetValue - startVal) * ease);
      setDisplayValue(current);

      if (progress < 1) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [targetValue, duration]);

  return displayValue;
}

export const ActivityGrid: React.FC<ActivityGridProps> = ({
  stepsCount,
  stepsTarget,
  onUpdateSteps,
  waterMl,
  waterTargetMl,
  onAddWater,
  onOpenWaterModal,
  burnedCalories,
  onOpenWorkoutModal,
  isFutureDate = false,
}) => {
  const [isEditingSteps, setIsEditingSteps] = useState(false);
  const [tempSteps, setTempSteps] = useState(stepsCount.toString());

  const animSteps = useAnimatedNumber(stepsCount);
  const animWater = useAnimatedNumber(waterMl);
  const animBurned = useAnimatedNumber(burnedCalories);

  const stepsPercent = Math.min(100, Math.round((stepsCount / stepsTarget) * 100));
  const waterPercent = Math.min(100, Math.round((waterMl / waterTargetMl) * 100));

  const handleQuickAddWater = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isFutureDate) {
      alert('🔒 Запись воды на будущие дни заблокирована!');
      return;
    }
    onAddWater(250);
    // Subtle drop pop animation effect
    confetti({
      particleCount: 15,
      spread: 40,
      origin: { y: 0.8 },
      colors: ['#38BDF8', '#0284C7', '#60A5FA'],
    });
  };

  const handleSaveSteps = () => {
    if (isFutureDate) {
      alert('🔒 Запись шагов на будущие дни заблокирована!');
      setIsEditingSteps(false);
      return;
    }
    const parsed = parseInt(tempSteps, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      onUpdateSteps(parsed);
    }
    setIsEditingSteps(false);
  };

  return (
    <motion.div layout className="max-w-md mx-auto my-3 px-1">
      <div className="grid grid-cols-3 gap-2.5">
        {/* 1. Steps Card (Шаги) */}
        <div
          onClick={() => {
            if (isFutureDate) {
              alert('🔒 Редактирование шагов на будущие дни заблокировано.');
              return;
            }
            setTempSteps(stepsCount.toString());
            setIsEditingSteps(true);
          }}
          className={`bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between transition-all cursor-pointer relative group ${
            isFutureDate
              ? 'opacity-60 bg-slate-50/50 dark:bg-slate-800/30'
              : 'hover:border-slate-200 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Footprints className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
              {stepsPercent}%
            </span>
          </div>

          <div className="mt-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">Шаги</h3>
            <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
              {animSteps.toLocaleString('ru-RU')}
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
              из {stepsTarget.toLocaleString('ru-RU')}
            </p>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
            <div
              className="bg-amber-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${stepsPercent}%` }}
            />
          </div>
        </div>

        {/* 2. Water Card (Вода + Quick Add Button) */}
        <div
          onClick={onOpenWaterModal}
          className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-sky-200 dark:hover:border-sky-800 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Droplets className="w-4 h-4 fill-sky-200 dark:fill-sky-900 stroke-sky-600 dark:stroke-sky-400" />
            </div>
            {/* Quick Add + Button */}
            <button
              onClick={handleQuickAddWater}
              className="w-7 h-7 rounded-xl bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shadow-sm shadow-sky-500/30 transition-transform active:scale-90"
              title="Добавить 250 мл"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          <div className="mt-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">Вода</h3>
            <p className="text-xs font-extrabold text-sky-700 dark:text-sky-400 mt-0.5">
              {animWater}{' '}
              <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">мл</span>
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
              из {waterTargetMl} мл
            </p>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
            <div
              className="bg-sky-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${waterPercent}%` }}
            />
          </div>
        </div>

        {/* 3. Workout Card (Тренировки) */}
        <div
          onClick={onOpenWorkoutModal}
          className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:border-orange-200 dark:hover:border-orange-800 transition-all cursor-pointer relative group"
        >
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded-full">
              ИИ-план
            </span>
          </div>

          <div className="mt-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">Тренировки</h3>
            <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {animBurned > 0 ? `🔥 ${animBurned} ккал` : '0 ккал'}
            </p>
            <p className="text-[10px] text-orange-600 dark:text-orange-400 font-semibold underline underline-offset-2 mt-0.5">
              План на сегодня →
            </p>
          </div>

          {/* Indicator */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: burnedCalories > 0 ? '100%' : '15%' }}
            />
          </div>
        </div>
      </div>

      {/* Edit Steps Modal */}
      {isEditingSteps && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl p-5 max-w-xs w-full shadow-xl border border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Записать шаги</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Укажите количество пройденных шагов за день:
            </p>

            <input
              type="number"
              value={tempSteps}
              onChange={(e) => setTempSteps(e.target.value)}
              className="w-full text-center text-2xl font-bold p-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl focus:border-orange-500 focus:outline-none mb-4"
              placeholder="0"
              autoFocus
            />

            <div className="flex gap-2">
              <button
                onClick={() => setIsEditingSteps(false)}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                Отмена
              </button>
              <button
                onClick={handleSaveSteps}
                className="flex-1 py-2.5 bg-orange-500 text-white text-xs font-semibold rounded-xl hover:bg-orange-600 shadow-md shadow-orange-500/20"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
