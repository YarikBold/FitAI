import React from 'react';
import { MacroNutrients } from '../types';

export function MealEstimate({
  calories,
  macros,
  onChange,
  manual = false,
}: {
  manual?: boolean;
  calories: number;
  macros: MacroNutrients;
  onChange: (calories: number, macros: MacroNutrients) => void;
}) {
  const fields = {
    calories: 'ккал',
    proteins_g: 'Белки, г',
    fats_g: 'Жиры, г',
    carbs_g: 'Углеводы, г',
    fiber_g: 'Клетчатка, г',
  };
  return (
    <fieldset className="nutrition-fields grid grid-cols-2 gap-2 text-xs">
      <legend className="pb-2 font-semibold">
        {manual
          ? 'На всю порцию'
          : 'Оценка приблизительная. Проверьте порцию и исправьте значения перед сохранением.'}
      </legend>
      {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
        <label key={key} data-nutrient={key} className={key === 'calories' ? 'col-span-2' : ''}>
          {fields[key]}
          <input
            type="number"
            inputMode="decimal"
            min={key === 'calories' ? 1 : 0}
            step="any"
            className="w-full mt-1 rounded-lg bg-white dark:bg-slate-950 border p-2 text-base"
            placeholder="0"
            value={key === 'calories' ? calories || '' : (macros[key] ?? 0)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const value = Math.max(0, event.target.valueAsNumber || 0);
              if (key === 'calories') onChange(value, macros);
              else onChange(calories, { ...macros, [key]: value });
            }}
          />
        </label>
      ))}
    </fieldset>
  );
}
