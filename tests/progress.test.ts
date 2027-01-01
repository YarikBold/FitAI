import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progressDays, recentWeights } from '../src/lib/progress';

test('Charts use local calendar days and the newest measurement per day, including the previous month', () => {
  const weights = ['2026-03-01', '2026-03-31', '2026-03-31', '2026-03-01', '2026-02-28', '2026-02-27'].map(
    (date, index) => ({ id: String(index), date, weight_kg: 70 + index, logged_at: date }),
  );
  const meals = [
    { date: '2026-03-31', calories: 120 },
    { date: '2026-03-31', calories: 180 },
    { date: '2026-04-01', calories: 50 },
  ];
  for (const hour of [0, 23]) {
    const days = progressDays(weights, meals, new Date(2026, 2, 31, hour, 15));
    assert.equal(new Set(days.map((day) => day.date)).size, 30);
    assert.deepEqual(days[0], { date: '02.03', weight: undefined, calories: undefined });
    assert.equal(days.filter((day) => day.weight !== undefined).length, 1);
    assert.deepEqual(days.at(-1), { date: '31.03', weight: 71, calories: 300 });
  }
  assert.deepEqual(
    recentWeights(weights)
      .slice(0, 5)
      .map((w) => w.id),
    ['1', '2', '0', '3', '4'],
  );
  assert.equal(weights[0].id, '0');
});
