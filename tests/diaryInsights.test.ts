import test from 'node:test';
import assert from 'node:assert/strict';
import { mealComment } from '../server/mealComment';
import { mainContribution } from '../src/lib/mealComment';
import { fastingWeek, hour } from '../src/lib/fasting';
import type { GeminiFoodAnalysis } from '../src/types';

test('Photo explanation separates observations, suppresses advice and stale serving values', () => {
  const basis = 'Видна половина булочки';
  const uncertainty = 'Толщину слоя сыра трудно определить.';
  assert.equal(mealComment({ portionBasis: basis, uncertainty }), basis + '.\n' + uncertainty);
  assert.equal(mealComment({ portionBasis: basis, uncertainty: basis }), basis + '.');
  assert.equal(mealComment({ portionBasis: '150 г каши', uncertainty: 'Советую добавить фрукт.' }), '');
  assert.equal(mealComment({ health_tip: 'В порции 330 ккал.' }), '');
  for (const claim of ['Погрешность на 10–15%.', 'Возможна ошибка в пять процентов.', 'Разница ±20 г.']) {
    assert.equal(mealComment({ portionBasis: basis, uncertainty: claim }), basis + '.');
  }
  assert.equal(mealComment(null), '');
});

test('Energy contribution follows portion edits and disappears after a total override', () => {
  const per100 = { calories: 100, proteins_g: 10, carbs_g: 15, fats_g: 0, fiber_g: 2 };
  const scan: GeminiFoodAnalysis = {
    title: 'Еда',
    meal_type: 'lunch',
    health_tip: '',
    confidence: 0.8,
    calories: 200,
    macros: per100,
    components: [
      { name: 'Гарнир', grams: 50, per100 },
      { name: 'Рыба', grams: 150, per100 },
    ],
  };
  assert.deepEqual(mainContribution(scan), { name: 'Рыба', percent: 75 });
  assert.equal(mainContribution({ ...scan, calories: 260 }), undefined);
  scan.components[0].grams = 150;
  assert.equal(mainContribution({ ...scan, calories: 300 }), undefined);
  scan.components[0].grams = 350;
  assert.deepEqual(mainContribution({ ...scan, calories: 500 }), { name: 'Гарнир', percent: 70 });
});

test('Week splits midnight, counts actual active time and keeps unfinished timers out of averages', () => {
  const now = +new Date(2026, 0, 4, 3);
  const iso = (h: number) => new Date(now + h * hour).toISOString();
  const week = fastingWeek(
    [
      { id: 'a', start_time: iso(-5), end_time: iso(11), target_hours: 16, status: 'active' },
      { id: 'b', start_time: iso(-32), end_time: iso(-18), target_hours: 14, status: 'completed' },
      { id: 'c', start_time: iso(-153), end_time: iso(-144), target_hours: 12, status: 'failed' },
      { id: 'd', start_time: 'bad', end_time: iso(-8), target_hours: 8, status: 'failed' },
    ],
    now,
  );
  assert.equal(week.days[6].duration, 3 * hour);
  assert.equal(week.days[5].duration, 11 * hour);
  assert.equal(week.days[0].duration, 3 * hour);
  assert.equal(week.recent.length, 3);
  assert.equal(week.sessions[0].duration, 5 * hour);
  assert.equal(week.completed, 1);
  assert.equal(week.finished, 2);
  assert.equal(week.average, 11.5 * hour);
  assert.equal(week.longest, 14 * hour);
});
