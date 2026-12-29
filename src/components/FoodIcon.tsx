import { foodArt } from '../lib/foodArt';
import {
  Salad,
  Soup,
  EggFried,
  Beef,
  Drumstick,
  Sandwich,
  Leaf,
  Apple,
  Pizza,
  Utensils,
  Fish,
  Wheat,
  Dessert,
  Nut,
  Shrimp,
  Hamburger,
  Carrot,
  Grape,
  Cherry,
  Croissant,
  CupSoda,
  IceCreamBowl,
  CakeSlice,
  Milk,
  Popcorn,
  type LucideIcon,
  Citrus,
  Banana,
  Bean,
  Coffee,
  CookingPot,
} from 'lucide-react';

// New favorites store stable IDs. Read old emoji keys without rewriting anyone's diary.
export const foodIcons: { id: string; label: string; Icon: LucideIcon; legacy: string[] }[] = [
  { id: 'salad', label: 'Салат', Icon: Salad, legacy: ['🥗'] },
  { id: 'soup', label: 'Каша', Icon: Soup, legacy: ['🥣', '🍜'] },
  { id: 'egg', label: 'Яичница', Icon: EggFried, legacy: ['🍳'] },
  { id: 'beef', label: 'Мясо', Icon: Beef, legacy: ['🥩'] },
  { id: 'chicken', label: 'Курица', Icon: Drumstick, legacy: ['🍗'] },
  { id: 'sandwich', label: 'Сэндвич', Icon: Sandwich, legacy: ['🥪'] },
  { id: 'leaf', label: 'Зелень', Icon: Leaf, legacy: ['🥑'] },
  { id: 'apple', label: 'Яблоко', Icon: Apple, legacy: ['🍎', '🍉'] },
  { id: 'pizza', label: 'Пицца', Icon: Pizza, legacy: ['🍕'] },
  { id: 'pasta', label: 'Паста', Icon: Utensils, legacy: ['🍝'] },
  { id: 'fish', label: 'Рыба', Icon: Fish, legacy: ['🍣', '🐟'] },
  { id: 'grain', label: 'Крупы', Icon: Wheat, legacy: ['🍙'] },
  { id: 'dessert', label: 'Десерт', Icon: Dessert, legacy: ['🥞'] },
  { id: 'nuts', label: 'Орехи', Icon: Nut, legacy: [] },
  { id: 'shrimp', label: 'Креветки', Icon: Shrimp, legacy: ['🍤'] },
  { id: 'burger', label: 'Бургер', Icon: Hamburger, legacy: ['🍔'] },
  { id: 'veggies', label: 'Овощи', Icon: Carrot, legacy: ['🌯'] },
  { id: 'grapes', label: 'Виноград', Icon: Grape, legacy: ['🍇'] },
  { id: 'berries', label: 'Ягоды', Icon: Cherry, legacy: ['🍓'] },
  { id: 'croissant', label: 'Круассан', Icon: Croissant, legacy: ['🥐'] },
  { id: 'drink', label: 'Напиток', Icon: CupSoda, legacy: ['🥤'] },
  { id: 'icecream', label: 'Мороженое', Icon: IceCreamBowl, legacy: ['🍨'] },
  { id: 'cake', label: 'Торт', Icon: CakeSlice, legacy: ['🍰'] },
  { id: 'dairy', label: 'Молочное', Icon: Milk, legacy: ['🧀'] },
  { id: 'popcorn', label: 'Попкорн', Icon: Popcorn, legacy: [] },
  { id: 'citrus', label: 'Цитрусовые', Icon: Citrus, legacy: ['🍊'] },
  { id: 'banana', label: 'Банан', Icon: Banana, legacy: ['🍌'] },
  { id: 'beans', label: 'Бобовые', Icon: Bean, legacy: ['🥔'] },
  { id: 'coffee', label: 'Кофе', Icon: Coffee, legacy: ['☕'] },
  { id: 'stew', label: 'Горячее', Icon: CookingPot, legacy: ['🍲'] },
];

export function mealIcon(type: string) {
  switch (type) {
    case 'breakfast':
      return 'soup';
    case 'lunch':
      return 'chicken';
    case 'dinner':
      return 'salad';
    default:
      return 'sandwich';
  }
}

export function FoodIcon({ value }: { value?: string }) {
  const key = typeof value === 'string' ? value.replace(/\uFE0F/g, '') : '';
  const item = foodIcons.find((item) => item.id === key || item.legacy.includes(key));
  const src = item && foodArt(item.label);
  if (src) return <img src={src} width={30} height={30} alt="" />;
  const Icon = item?.Icon || Utensils;
  return <Icon size={22} strokeWidth={1.85} aria-hidden="true" className="shrink-0" />;
}
