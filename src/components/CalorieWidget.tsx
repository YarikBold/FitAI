import React from 'react';
import { ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import type { MacroNutrients } from '../types';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
interface CalorieWidgetProps {
  targetCalories: number; // Base profile target for this day
  eatenCalories: number;
  burnedCalories: number; // From workouts
  stepsBurnedCalories?: number; // From steps
  macrosLogged: MacroNutrients;
  macrosTarget: MacroNutrients; // Dynamic macro targets

  dayName?: string;
  dayOffset?: number;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU');
function Macro({
  name,
  value,
  target,
  color,
}: {
  name: string;
  value: number;
  target: number;
  color: string;
}) {
  const count = useAnimatedNumber(Math.round(value));
  return (
    <div>
      <small>{name}</small>
      <b>{fmt(count)}</b> <span>/ {fmt(target)} г</span>
      <div className="fit-track">
        <i style={{ width: Math.min(100, (value / Math.max(1, target)) * 100) + '%', background: color }} />
      </div>
    </div>
  );
}
export function CalorieWidget({
  targetCalories,
  eatenCalories,
  burnedCalories,
  stepsBurnedCalories = 0,
  macrosLogged,
  macrosTarget,
  dayName,
  dayOffset = 0,
}: CalorieWidgetProps) {
  const target = targetCalories + burnedCalories + stepsBurnedCalories;
  const left = useAnimatedNumber(target - eatenCalories),
    eaten = useAnimatedNumber(eatenCalories);
  const percent = target > 0 ? Math.round((eatenCalories * 100) / target) : 0;
  const pct = useAnimatedNumber(percent);
  return (
    <details className="fit-energy">
      <summary>
        <div className="fit-between">
          <div>
            <div className="fit-caption">
              {left < 0 ? 'Сверх цели' : 'Осталось на день'} <ChevronDown size={16} />
            </div>
            <div className="fit-total">
              {fmt(Math.abs(left))} <span>ккал</span>
            </div>
            <small>
              Съедено {fmt(eaten)} из {fmt(target)}
            </small>
          </div>
          <div className="fit-ring">
            <svg viewBox="0 0 110 110" aria-hidden="true">
              <circle cx="55" cy="55" r="48" stroke="#ffffff26" strokeWidth="10" fill="none" />
              {percent > 0 && (
                <motion.circle
                  cx="55"
                  cy="55"
                  r="48"
                  stroke={percent > 100 ? '#ff9866' : '#b2f3ac'}
                  strokeWidth="10"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: Math.min(1, percent / 100) }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                />
              )}
            </svg>
            <b>{fmt(pct)}%</b>
          </div>
        </div>
        <div className="fit-macros">
          <Macro
            name="Белки"
            value={macrosLogged.proteins_g}
            target={macrosTarget.proteins_g}
            color="#b1f1b1"
          />
          <Macro name="Жиры" value={macrosLogged.fats_g} target={macrosTarget.fats_g} color="#ffd58b" />
          <Macro name="Углеводы" value={macrosLogged.carbs_g} target={macrosTarget.carbs_g} color="#b5bcff" />
        </div>
      </summary>
      <div className="fit-calc">
        <div>
          База на {dayName?.toLowerCase()} с поправкой {dayOffset > 0 ? '+' : ''}
          {dayOffset} ккал · {fmt(targetCalories)} ккал
        </div>
        <div>
          Шаги +{fmt(stepsBurnedCalories)} · Тренировки +{fmt(burnedCalories)} ккал
        </div>
        <div>
          Клетчатка {fmt(macrosLogged.fiber_g || 0)} / {fmt(macrosTarget.fiber_g || 0)} г
        </div>
      </div>
    </details>
  );
}
