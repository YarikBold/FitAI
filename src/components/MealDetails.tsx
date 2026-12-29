import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, Sparkles, Star, Trash2, X, Utensils } from 'lucide-react';
import type { MealLog, FavoriteMeal } from '../types';
import { getFoodThumbnailUrl } from '../lib/foodImage';
import { useTelegramBack } from '../lib/miniApp';
import { mealIcon } from './FoodIcon';

const nutrients = [
  ['proteins_g', 'Белки', 4, '#53b9d1'],
  ['fats_g', 'Жиры', 9, '#f4b442'],
  ['carbs_g', 'Углеводы', 4, '#fd895f'],
] as const;
const fmt = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

export function favoriteFromMeal(meal: MealLog): Omit<FavoriteMeal, 'id'> {
  const { title, calories, proteins_g, fats_g, carbs_g, fiber_g, meal_type } = meal;
  return {
    title,
    calories,
    proteins_g,
    fats_g,
    carbs_g,
    fiber_g: fiber_g || 0,
    meal_type,
    icon: mealIcon(meal_type),
  };
}

export function MealStrip({ meal }: { meal: MealLog }) {
  if (!nutrients.some(([key]) => meal[key] > 0)) return null;
  return (
    <span className="meal-strip" aria-hidden="true">
      {nutrients.map(([key, , factor, color]) => (
        <i key={key} style={{ flex: Math.max(0, meal[key] || 0) * factor, background: color }} />
      ))}
    </span>
  );
}

interface Props {
  meal: MealLog;
  meta: string;
  favorite: boolean;
  onFavorite?: () => void;
  onDelete: () => void;
  onUpdate?: (meal: MealLog) => void;
  close: () => void;
}

export function MealDetails({ meal, meta, favorite, onFavorite, onDelete, onUpdate, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const base = Number(meal.portion) > 0 ? Number(meal.portion) : 1;
  const [count, setCount] = useState(base);
  const [confirm, setConfirm] = useState(false);
  const dismiss = () => (confirm ? setConfirm(false) : close());
  useTelegramBack(true, dismiss);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.documentElement.style.overflow = before;
    };
  }, []);
  const src = getFoodThumbnailUrl(meal.meal_type, meal.photo_url, meal.title);
  const scale = (value: number) => Math.round((((value || 0) * count) / base) * 10) / 10;
  const adjusted: MealLog = {
    ...meal,
    portion: count,
    calories: Math.round((meal.calories * count) / base),
    proteins_g: scale(meal.proteins_g),
    fats_g: scale(meal.fats_g),
    carbs_g: scale(meal.carbs_g),
    fiber_g: scale(meal.fiber_g),
    ingredients_g: meal.ingredients_g?.map((item) => ({ ...item, grams: scale(item.grams) })),
  };
  const ingredients = adjusted.ingredients_g;
  return (
    <dialog
      ref={ref}
      className="meal-detail"
      aria-labelledby="meal-name"
      data-no-swipe
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="meal-sheet">
        <header className="meal-hero">
          <div className="meal-toolbar">
            <span>
              <Utensils size={15} />
              {meta}
            </span>
            {onFavorite && (
              <button
                aria-pressed={favorite}
                aria-label={favorite ? 'Удалить из избранного' : 'Добавить в избранное'}
                onClick={onFavorite}
              >
                <Star size={19} fill={favorite ? 'currentColor' : 'none'} />
              </button>
            )}
            <button aria-label="Закрыть карточку блюда" onClick={close}>
              <X size={21} />
            </button>
          </div>
          <div className="meal-summary">
            <div>
              <h2 id="meal-name">{meal.title}</h2>
              <p aria-live="polite">
                <b key={count}>{fmt(adjusted.calories)}</b> ккал
              </p>
            </div>
            <div className="meal-visual" data-art={src.startsWith('/food/')}>
              <img src={src} alt="" referrerPolicy="no-referrer" />
            </div>
          </div>
        </header>
        <div className="meal-body">
          <div className="meal-size">
            <div>
              Порции
              {ingredients?.length > 0 && (
                <small>≈ {fmt(Math.round(ingredients.reduce((s, i) => s + i.grams, 0)))} г</small>
              )}
            </div>
            {onUpdate ? (
              <div className="meal-step">
                <button
                  aria-label="Уменьшить порцию"
                  disabled={count <= 0.25}
                  onClick={() => setCount(Math.max(0.25, count - 0.25))}
                >
                  <Minus size={17} />
                </button>
                <output>{fmt(count)}</output>
                <button aria-label="Увеличить порцию" onClick={() => setCount(count + 0.25)}>
                  <Plus size={17} />
                </button>
              </div>
            ) : (
              <b>{fmt(count)}</b>
            )}
          </div>
          <section className="meal-nutrition">
            <h3>Пищевая ценность</h3>
            <MealStrip meal={adjusted} />
            <dl>
              {nutrients.map(([key, name, , color]) => (
                <div key={key}>
                  <dt>
                    <i style={{ background: color }} />
                    {name}
                  </dt>
                  <dd>{fmt(adjusted[key])} г</dd>
                </div>
              ))}
              <div>
                <dt>
                  <i />
                  Клетчатка
                </dt>
                <dd>{fmt(adjusted.fiber_g)} г</dd>
              </div>
            </dl>
          </section>
          {ingredients?.length > 0 && (
            <details className="meal-composition">
              <summary>Состав порции · {ingredients.length}</summary>
              {ingredients.map((item, i) => (
                <div key={i}>
                  <span>{item.name}</span>
                  <b>{fmt(item.grams)} г</b>
                </div>
              ))}
            </details>
          )}
          {(meal.ai_comment || meal.health_score != null) && (
            <section className="meal-note">
              <h3>
                <Sparkles size={16} />
                Что учтено в оценке
              </h3>
              {meal.ai_comment && <p>{meal.ai_comment}</p>}
              {meal.confidence != null && meal.confidence < 0.7 && (
                <small>Низкая уверенность в распознавании</small>
              )}
              {meal.health_score != null && <small>Оценка ИИ · {meal.health_score}/10</small>}
            </section>
          )}
        </div>
        <footer>
          {confirm ? (
            <>
              <button
                className="meal-remove"
                onClick={() => {
                  onDelete();
                  close();
                }}
              >
                Удалить запись
              </button>
              <button onClick={() => setConfirm(false)}>Отмена</button>
            </>
          ) : (
            <>
              <button className="meal-remove" aria-label="Удалить блюдо" onClick={() => setConfirm(true)}>
                <Trash2 size={18} />
              </button>
              {count !== base && onUpdate ? (
                <button
                  className="meal-save"
                  onClick={() => {
                    onUpdate(adjusted);
                    close();
                  }}
                >
                  <Check size={18} />
                  Сохранить порцию
                </button>
              ) : (
                <button onClick={close}>Закрыть</button>
              )}
            </>
          )}
        </footer>
      </div>
    </dialog>
  );
}
