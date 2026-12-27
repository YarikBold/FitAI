import React from 'react';
import { X } from 'lucide-react';
import type { MealLog } from '../types';

export function ManualMeal({
  date,
  onSave,
  onClose,
}: {
  date: string;
  onSave: (meal: Omit<MealLog, 'id'>) => void;
  onClose: () => void;
}) {
  const input = 'mt-1 w-full rounded-xl border border-slate-200 p-2 text-base font-normal';
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const title = String(values.get('title')).trim();
    if (!title) return;
    onSave({
      title,
      date,
      meal_type: values.get('type') as MealLog['meal_type'],
      calories: Number(values.get('calories')),
      proteins_g: Number(values.get('proteins_g')),
      fats_g: Number(values.get('fats_g')),
      carbs_g: Number(values.get('carbs_g')),
      fiber_g: Number(values.get('fiber_g')),
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });
    onClose();
  }
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <form
        onSubmit={submit}
        role="dialog"
        aria-label="Добавить еду"
        className="w-full max-w-md rounded-3xl bg-white p-5 space-y-4 text-xs font-semibold max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Добавить еду</h2>
          <button type="button" aria-label="Закрыть" onClick={onClose}>
            <X />
          </button>
        </div>
        <label className="block">
          Название блюда
          <input
            className={input}
            name="title"
            pattern=".*\S.*"
            maxLength={150}
            required
            placeholder="Например, омлет"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Приём пищи
            <select className={input} name="type">
              <option value="breakfast">Завтрак</option>
              <option value="lunch">Обед</option>
              <option value="dinner">Ужин</option>
              <option value="snack">Перекус</option>
            </select>
          </label>
          {Object.entries({
            calories: 'Калории (ккал)',
            proteins_g: 'Белки (г)',
            fats_g: 'Жиры (г)',
            carbs_g: 'Углеводы (г)',
            fiber_g: 'Клетчатка (г)',
          }).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                className={input}
                type="number"
                min="0"
                max="99999"
                name={name}
                step={name === 'calories' ? 1 : 0.1}
                required={name === 'calories'}
                placeholder="0"
              />
            </label>
          ))}
        </div>
        <button className="rounded-xl bg-orange-600 py-3 text-white font-bold w-full">Сохранить блюдо</button>
      </form>
    </div>
  );
}
