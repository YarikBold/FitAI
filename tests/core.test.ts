import test from 'node:test';
import assert from 'node:assert/strict';
import { convertLogs } from '../server/antigravity';
import { diary, outputs } from '../server/schema';
import { DEFAULT_PROFILE, getDailyTargetForDate, getLocalDateString } from '../src/lib/storage';
import { getDayNameFromDate, adaptWorkoutForVenue } from '../src/lib/workoutSchedule';

const row = {
  user_id: 'example',
  id: 'w1',
  date: '2025-03-05',
  completed: true,
  display_title: 'Бег',
  session_type: 'cardio',
  total_duration_minutes: 25,
};
test('import keeps source day, separates accounts and skips repeats/incomplete logs', () => {
  const results = convertLogs([row, row, { ...row, id: 'w2', completed: false }], 'example');
  assert.equal(results.length, 1);
  assert.equal(results[0].date, row.date);
  assert.equal(results[0].calories_unknown, true);
  assert.equal(results[0].duration_minutes, 25);
  assert.notEqual(results[0].id, convertLogs([{ ...row, user_id: 'other' }])[0].id);
});
test('import rejects invalid date, mixed or mismatched profiles and negative values', () => {
  assert.throws(() => convertLogs([{ ...row, date: '2025-02-29' }]));
  assert.throws(() => convertLogs([row], 'other'));
  assert.throws(() => convertLogs([row, { ...row, user_id: 'other' }]));
  assert.throws(() => convertLogs([{ ...row, total_duration_minutes: -1 }]));
});
test('weekly offsets preserve the total and local day', () => {
  const days = Array.from({ length: 7 }, (_, i) => getLocalDateString(new Date(2025, 2, 3 + i, 0, 1)));
  assert.equal(getDayNameFromDate(days[0]), 'Понедельник');
  assert.equal(days[0], '2025-03-03');
  assert.equal(
    days
      .map((d) => getDailyTargetForDate(d, 2200, DEFAULT_PROFILE.macros).targetCalories)
      .reduce((a, b) => a + b),
    15400,
  );
});
test('changing venue twice keeps one suffix and original plan intact', () => {
  const initial = DEFAULT_PROFILE.workout_plan.schedule[0];
  const next = adaptWorkoutForVenue(adaptWorkoutForVenue(initial, 'outdoor'), 'home');
  assert.equal(next.workout_name, initial.workout_name + ' (Дома)');
  assert.equal(next.venue, 'home');
});
test('diary validation permits an empty list and rejects malformed entries', () => {
  const data = {
    profile: DEFAULT_PROFILE,
    meals: [],
    workouts: [],
    weights: [],
    notes: [],
    favorites: [],
    water: {},
    steps: {},
  };
  assert.ok(diary.safeParse(data).success);
  assert.ok(!diary.safeParse({ ...data, meals: [{}] }).success);
  assert.ok(!diary.safeParse({ ...data, steps: { '2025-03-03': -1 } }).success);
});
test('all structured AI responses need usable data', () => {
  assert.equal(Object.keys(outputs).length, 7);
  for (const schema of Object.values(outputs)) assert.equal(schema.safeParse({}).success, false);
  const parser = outputs['parse-text-voice'];
  assert.equal(parser.safeParse({ type: 'food', weight: { weight_kg: 60 } }).success, false);
  assert.equal(parser.safeParse({ type: 'weight', weight: { weight_kg: 60 } }).success, true);
});
