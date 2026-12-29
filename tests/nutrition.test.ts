import { scalePortion, mealTotals } from '../src/lib/mealTotals';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { calculateKbzhu } from '../src/lib/nutrition';
import { analysis } from '../server/geminiValidation';
import { portionExamples } from '../server/portionExamples';
import { foodArt } from '../src/lib/foodArt';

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

test('Single plate geometry checks mass without altering known weights', () => {
  const geometry = { shape: 'square', widthCm: 20, coveragePct: 50, meanDepthCm: 2, density: 1 };
  const food = {
    name: 'Продукт',
    grams: 100,
    per100: { calories: 100, proteins_g: 10, carbs_g: 15, fats_g: 0, fiber_g: 2 },
  };
  const value = { title: 'Порция', health_tip: '', confidence: 0.6, components: [food], geometry };
  assert.equal(analysis.parse(value).calories, 165);
  assert.equal(analysis.parse({ ...value, geometry: { ...geometry, density: 0 } }).calories, 100);
  assert.equal(analysis.parse({ ...value, components: [{ ...food, method: 'known' }] }).calories, 100);
  assert.equal(analysis.parse({ ...value, comparisonGrams: 130 }).calories, 130);
  assert.equal(analysis.parse({ ...value, comparisonGrams: 65 }).calories, 100);
  assert.equal(analysis.parse({ ...value, comparisonGrams: 0 }).calories, 165);
  assert.equal(
    analysis.parse({ ...value, comparisonGrams: 140, components: [{ ...food, method: 'known' }] }).calories,
    100,
  );
});

test('Visual scale examples are separate from the target image and contain only public reference photos', () => {
  const [images, answers] = portionExamples();
  assert.equal(images.role, 'user');
  assert.equal(answers.role, 'model');
  const photos = images.parts.filter((p) => p.inlineData);
  assert.equal(photos.length, 5);
  assert.equal(answers.parts[0].text.split('\n').length, photos.length);
  for (const p of photos) {
    assert.equal(p.inlineData.mimeType, 'image/jpeg');
    assert.ok(p.inlineData.data.startsWith('/9j/'));
  }
});
