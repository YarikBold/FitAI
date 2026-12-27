import React, { useState, useEffect, useRef } from 'react';
import { Flame, Sparkles, Zap, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MacroNutrients } from '../types';

interface CalorieWidgetProps {
  targetCalories: number; // Base profile target for this day
  eatenCalories: number;
  burnedCalories: number; // From workouts
  stepsBurnedCalories?: number; // From steps
  macrosLogged: MacroNutrients;
  macrosTarget: MacroNutrients; // Dynamic macro targets
  hasWorkoutToday: boolean;
  dayName?: string;
  dayOffset?: number;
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

export const CalorieWidget: React.FC<CalorieWidgetProps> = ({
  targetCalories,
  eatenCalories,
  burnedCalories,
  stepsBurnedCalories = 0,
  macrosLogged,
  macrosTarget,
  hasWorkoutToday,
  dayName,
  dayOffset = 0,
}) => {
  const totalActiveBurned = burnedCalories + stepsBurnedCalories;
  // Dynamic Calorie Target = Base Target + Burned Active Calories
  const dynamicTargetCalories = targetCalories + totalActiveBurned;

  // Remaining Calories = Dynamic Target - Eaten
  const remainingCalories = dynamicTargetCalories - eatenCalories;

  // Animated smooth numbers
  const animRemaining = useAnimatedNumber(remainingCalories);
  const animDynamicTarget = useAnimatedNumber(dynamicTargetCalories);
  const animEaten = useAnimatedNumber(eatenCalories);
  const animActiveBurned = useAnimatedNumber(totalActiveBurned);
  const animTargetBase = useAnimatedNumber(targetCalories);

  const animProtein = useAnimatedNumber(Math.round(macrosLogged.proteins_g));
  const animFat = useAnimatedNumber(Math.round(macrosLogged.fats_g));
  const animCarb = useAnimatedNumber(Math.round(macrosLogged.carbs_g));
  const animFiber = useAnimatedNumber(Math.round(macrosLogged.fiber_g || 0));

  // Progress ratio calculation based on dynamic target
  const progressPercent =
    dynamicTargetCalories > 0 ? Math.min(100, Math.max(0, (eatenCalories / dynamicTargetCalories) * 100)) : 0;

  // Circular progress dimensions
  const size = 200;
  const strokeWidth = 14;
  const center = size / 2;
  const radius = center - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  // Helper macro bar percentage
  const getPercent = (current: number, target: number) => {
    if (!target || target <= 0) return 0;
    return Math.min(100, Math.round((current / target) * 100));
  };

  return (
    <motion.div
      layout
      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 max-w-md mx-auto my-3 relative overflow-hidden transition-colors"
    >
      {/* Background soft decorative gradient */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-orange-50/70 dark:bg-orange-950/30 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

      {/* Top Header Label */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-500 bg-orange-50 dark:bg-orange-950/80 px-2 py-0.5 rounded-full border border-orange-100 dark:border-orange-800">
            Динамический КБЖУ
          </span>
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">Расчет нормы на день</h2>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/80 px-2 py-1 rounded-xl font-semibold flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-500 fill-amber-400" />
            <span>Остаток = Норма − Съедено</span>
          </span>
        </div>
      </div>

      {/* Dynamic Calories Explanation Badge */}
      <div className="bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-yellow-500/10 border border-orange-200/80 dark:border-orange-800/60 p-2.5 rounded-2xl mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-orange-500/30">
            <Activity className="w-4 h-4" />
          </div>
          <div className="text-[11px] leading-tight">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {dayName ? `${dayName}` : 'Динамический перерасчет'}:
              {dayOffset !== 0 && (
                <span className="text-orange-600 dark:text-orange-400 font-bold ml-1">
                  ({dayOffset > 0 ? `+${dayOffset}` : dayOffset} ккал)
                </span>
              )}
            </span>
            <div className="text-slate-600 dark:text-slate-400 mt-0.5">
              База дня <span className="font-bold">{animTargetBase}</span> + Нагрузка{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">+{animActiveBurned}</span> ={' '}
              <span className="font-extrabold text-orange-600 dark:text-orange-400">
                {animDynamicTarget} ккал
              </span>
            </div>
          </div>
        </div>

        {totalActiveBurned > 0 && (
          <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-full border border-amber-300 dark:border-amber-800 shrink-0">
            +{animActiveBurned} ккал
          </span>
        )}
      </div>

      {/* Main Ring & Counter Container */}
      <div className="flex flex-col items-center justify-center my-1 relative">
        <div className="relative w-[200px] h-[200px] flex items-center justify-center">
          {/* SVG Progress Arc */}
          <svg width={size} height={size} className="transform -rotate-90">
            {/* Background Circle */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              fill="transparent"
              className="text-slate-100 dark:text-slate-800"
            />
            {/* Filled Progress Arc */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              stroke="url(#calorieGradient)"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out"
            />
            <defs>
              <linearGradient id="calorieGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F97316" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
          </svg>

          {/* Center Info Content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2">
            {/* Remaining Big Number */}
            <motion.span
              key={animRemaining}
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.2 }}
              className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-none"
            >
              {animRemaining >= 0 ? animRemaining.toLocaleString('ru-RU') : `0`}
            </motion.span>
            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
              {remainingCalories < 0 ? 'Превышение!' : 'ккал осталось'}
            </span>

            {/* Burned Flame Badge inside circle */}
            {totalActiveBurned > 0 && (
              <div className="mt-2 flex items-center gap-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-sm animate-pulse">
                <Flame className="w-3 h-3 fill-yellow-300 stroke-none" />
                <span>+{animActiveBurned} ккал</span>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Formula breakdown stats row */}
        <div className="grid grid-cols-4 gap-1.5 w-full mt-4 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-800 text-center text-[10px]">
          <div>
            <p className="text-slate-400 dark:text-slate-500 font-medium">База</p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{animTargetBase}</p>
          </div>
          <div className="border-l border-slate-200 dark:border-slate-700">
            <p className="text-slate-400 dark:text-slate-500 font-medium">Активность</p>
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">+{animActiveBurned}</p>
          </div>
          <div className="border-l border-slate-200 dark:border-slate-700">
            <p className="text-slate-400 dark:text-slate-500 font-medium">Цель дня</p>
            <p className="text-xs font-bold text-orange-600 dark:text-orange-400">{animDynamicTarget}</p>
          </div>
          <div className="border-l border-slate-200 dark:border-slate-700">
            <p className="text-slate-400 dark:text-slate-500 font-medium">Съедено</p>
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{animEaten}</p>
          </div>
        </div>
      </div>

      {/* Macro Nutrients (БЖУ) & Fiber Section */}
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-orange-500" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Динамический БЖУ под нагрузку
            </span>
          </div>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
            Факт / Адапт. цель
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {/* Protein (Белки) */}
          <div className="bg-slate-50/80 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Белки</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{animProtein}г</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${getPercent(macrosLogged.proteins_g, macrosTarget.proteins_g)}%` }}
              />
            </div>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 text-right mt-1">
              из {macrosTarget.proteins_g}г
            </p>
          </div>

          {/* Fats (Жиры) */}
          <div className="bg-slate-50/80 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Жиры</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{animFat}г</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-amber-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${getPercent(macrosLogged.fats_g, macrosTarget.fats_g)}%` }}
              />
            </div>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 text-right mt-1">
              из {macrosTarget.fats_g}г
            </p>
          </div>

          {/* Carbs (Углеводы) */}
          <div className="bg-slate-50/80 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Угл.</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{animCarb}г</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${getPercent(macrosLogged.carbs_g, macrosTarget.carbs_g)}%` }}
              />
            </div>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 text-right mt-1">
              из {macrosTarget.carbs_g}г
            </p>
          </div>

          {/* Fiber (Клетчатка) */}
          <div className="bg-slate-50/80 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Клетч.</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{animFiber}г</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-teal-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${getPercent(macrosLogged.fiber_g, macrosTarget.fiber_g)}%` }}
              />
            </div>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 text-right mt-1">
              из {macrosTarget.fiber_g}г
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
