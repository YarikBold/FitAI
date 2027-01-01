import { scalePortion, mealTotals } from '../src/lib/mealTotals';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { calculateKbzhu } from '../src/lib/nutrition';
import { analysis } from '../server/geminiValidation';
import { foodArt } from '../src/lib/foodArt';
import { plateArea, measurePlate } from '../src/lib/plateArea';

test('Adult maintenance follows activity and sex, zero rate keeps maintenance', () => {
  const levels = ['sedentary', 'light', 'moderate', 'high', 'extreme'] as const;
  assert.deepEqual(
    levels.map((level) => calculateKbzhu(30, 'male', 80, 180, level, 'maintain').target_calories),
    [2136, 2448, 2759, 3071, 3382],
  );
  assert.equal(calculateKbzhu(30, 'female', 80, 180, 'moderate', 'lose', 0).target_calories, 2502);
  assert.equal(calculateKbzhu(30, 'male', 80, 180, 'moderate', 'lose', 0.2).target_calories, 2539);
});
test('Macro energy matches targets and loss never becomes a surplus', () => {
  for (const gender of ['male', 'female'] as const)
    for (const weight of [48, 78.5, 120, 190])
      for (const age of [19, 40, 75])
        for (const level of ['sedentary', 'light', 'moderate', 'high', 'extreme'] as const)
          for (const goal of ['lose', 'maintain', 'gain'] as const) {
            const {
              target_calories: t,
              maintenance: m,
              macros: a,
            } = calculateKbzhu(age, gender, weight, 165, level, goal, 1.2);
            assert.ok(Math.abs(4 * (a.proteins_g + a.carbs_g) + 9 * a.fats_g - t) <= 2);
            assert.ok(goal === 'lose' ? t <= m && t >= 0.8 * m : goal === 'gain' ? t > m : t === m);
          }
});
test('Photo portions sum before rounding and inconsistent estimates are rejected', () => {
  const rice = {
    name: 'Рис',
    grams: 150,
    per100: { calories: 130, proteins_g: 2.7, fats_g: 0.3, carbs_g: 28, fiber_g: 0.4 },
  };
  const oil = {
    name: 'Масло',
    grams: 10,
    per100: { calories: 900, proteins_g: 0, fats_g: 100, carbs_g: 0, fiber_g: 0 },
  };
  const data = { title: 'Рис с маслом', confidence: 0.6, health_tip: '', components: [rice, oil] };
  const result = analysis.parse(data);
  assert.equal(result.calories, 285);
  const scaled = scalePortion(result.components, 320);
  assert.deepEqual(
    scaled.map((c) => c.grams),
    [300, 20],
  );
  assert.equal(mealTotals(scaled).calories, 570);
  assert.equal(result.macros.carbs_g, 42);
  for (const components of [
    [],
    [{ ...rice, grams: -5 }],
    [{ ...rice, per100: { ...rice.per100, calories: 600 } }],
  ])
    assert.equal(analysis.safeParse({ ...data, components }).success, false);
});
test('Food art selects local files by dish before ingredients', () => {
  for (const [title, asset] of [
    ['Салат с яйцом', 'green_salad'],
    ['Куриная грудка с рисом', 'poultry_leg'],
    ['Овсяная каша с ягодами', 'bowl_with_spoon'],
    ['Пицца', 'pizza'],
    ['Виноград', 'grapes'],
    ['Вино красное', 'wine_glass'],
    ['Watermelon', 'watermelon'],
    ['Батончик', 'chocolate_bar'],
    ['Tomato', 'tomato'],
    ['Сёмга', 'fish'],
  ]) {
    const url = foodArt(title);
    assert.equal(url, '/food/' + asset + '.webp');
    assert.ok(existsSync('public' + url));
  }
  assert.equal(foodArt('Неизвестный продукт'), undefined);
});

test('Photo mass uses a bounded second measure and respects explicit weights', () => {
  const mass = (method: string, quantity: number, gramsPerUnit: number) => {
    const result = analysis.parse({
      title: 'Фрукты',
      confidence: 0.6,
      health_tip: '',
      components: [
        {
          name: 'Яблоки',
          grams: 200,
          method,
          quantity,
          gramsPerUnit,
          per100: { calories: 52, proteins_g: 0.3, fats_g: 0.2, carbs_g: 14, fiber_g: 2.4 },
        },
      ],
    });
    assert.equal('method' in result.components[0], false);
    return result.components[0].grams;
  };
  assert.equal(mass('pieces', 2, 150), 270);
  assert.equal(mass('volume', 300, 0.8), 220);
  assert.equal(mass('known', 2, 150), 200);
  assert.equal(mass('pieces', 15, 200), 200);
  assert.equal(mass('volume', 2, 100), 200);
});

test('Overhead measurement ignores flat surfaces, peripheral clutter, notes and multiple views', async () => {
  const image = new Uint8ClampedArray(160 * 120 * 4).fill(230);
  assert.equal(plateArea(image, 160, 120), undefined);
  for (let y = 40; y < 80; y++) {
    for (let x = 60; x < 100; x++) image.set([y % 2 ? 160 : 90, 70, 20, 255], (y * 160 + x) * 4);
    image.set([160, 70, 20, 255], (y * 160 + 2) * 4);
  }
  assert.equal(plateArea(image, 160, 120), 1600 / 14400);
  image.fill(40);
  assert.equal(plateArea(image, 160, 120), undefined);
  for (const body of [{ imagesBase64: ['a', 'b'] }, { imagesBase64: ['a'], userNotes: '150 г' }]) {
    assert.equal(await measurePlate(body), body);
  }
});

test('Plate adjustment is bounded, preserves proportions and never overrides explicit weights', () => {
  const food = {
    name: 'Продукт',
    grams: 100,
    per100: { calories: 100, proteins_g: 10, carbs_g: 15, fats_g: 0 },
  };
  const value = {
    title: 'Порция',
    health_tip: '',
    confidence: 0.6,
    components: [food],
    layer: 'single',
    plateArea: 0.1,
  };
  const result = analysis.parse(value);
  assert.equal(result.calories, 74);
  assert.equal(result.macros.proteins_g, 7.4);
  assert.equal('plateArea' in result, false);
  assert.equal(analysis.parse({ ...value, plateArea: 0.5 }).calories, 180);
  assert.equal(analysis.parse({ ...value, plateArea: 0.04 }).calories, 45);
  assert.equal(analysis.parse({ ...value, plateArea: 0.8 }).calories, 100);
  assert.equal(analysis.parse({ ...value, layer: 'unknown' }).calories, 100);
  assert.equal(analysis.parse({ ...value, plateArea: undefined }).calories, 100);
  assert.equal(analysis.parse({ ...value, components: [{ ...food, method: 'known' }] }).calories, 100);
  const pair = analysis.parse({ ...value, components: [food, { ...food, grams: 50 }] }).components;
  assert.ok(Math.abs(pair[0].grams - 2 * pair[1].grams) < 0.2);
});
