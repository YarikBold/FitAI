import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialAngle, dialValue, stepIncrement } from '../src/lib/arcDial';

test('Angles stay continuous when dragging through midnight and back', () => {
  let last = 240;
  for (const degrees of [255, 305, 345, 359, 360, 361, 371, 359, 275, 200, 120, 110, 80, 40, 0, -1]) {
    const rad = (degrees * Math.PI) / 180;
    last = dialAngle(Math.sin(rad), -Math.cos(rad), last);
    assert.ok(Math.abs(last - degrees) < 1e-8);
    assert.equal(dialValue(last, 120, 360, 8, 24, 1), Math.min(24, Math.max(8, Math.round(degrees / 15))));
  }
  assert.equal(dialAngle(0, -1, 240), 360);
  assert.equal(dialAngle(0, 1, 240), 180);
});

test('Step arc uses the custom goal and can select both endpoints even for uneven goals', () => {
  for (const goal of [1, 37, 300, 1200, 7654, 8000, 10000, 10027, 12000]) {
    const steps = (a: number) => dialValue(a, -90, 90, 0, goal, stepIncrement(goal));
    assert.equal(steps(-100), 0);
    assert.equal(steps(90), goal);
    assert.equal(steps(95), goal);
    assert.ok(Math.abs(steps(0) - goal / 2) <= stepIncrement(goal) / 2);
    for (let i = -89; i <= 90; i++) assert.ok(steps(i) >= steps(i - 1));
  }
});
