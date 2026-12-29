import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deltaText, parseWeight, weighTime, weightDelta, weightPlot, weightSeries } from '../src/lib/weight';

const measurement = (date: string, weight_kg: number, id = date) => ({
  id,
  date,
  weight_kg,
  logged_at: date,
});

test('Measurements accept Russian decimals and preserve a 100 g step', () => {
  assert.equal(parseWeight(' 20,1 '), 20.1);
  assert.equal(parseWeight('299.9'), 299.9);
  assert.equal(parseWeight('83'), 83);
  for (const raw of ['', '20', '300', '85кг', '85,', '85.55', '5e1', '85.2,0'])
    assert.equal(parseWeight(raw), null);
  assert.equal(deltaText(weightDelta(85.1, 85.2)), '−0,1 кг');
  assert.equal(weighTime('2026-03-16'), '');
  assert.equal(weighTime('08:15:40'), '08:15');
});
test('History keeps every reading, daily chart takes the last measurement inside the selected dates', () => {
  const records = [
    measurement('2027-01-03', 74),
    measurement('2027-01-02', 76, 'evening'),
    measurement('2027-01-02', 75, 'morning'),
    measurement('2026-12-27', 80),
    measurement('2026-12-26', 81),
  ];
  const { entries, points } = weightSeries(records, '2027-01-02', 7);
  assert.deepEqual(entries, records.slice(1, 4));
  assert.deepEqual(points, [records[3], records[1]]);
  assert.equal(weightSeries(records, '2027-01-02', 0).entries.length, 4);
  assert.deepEqual(weightSeries(records, '2026-01-02', 30).points, []);
  assert.equal(weightPlot(points).average, 78);
});
test('Weight graph uses calendar distances even with gaps and constant or single readings', () => {
  const points = ['2026-03-28', '2026-03-29', '2026-04-01'].map((day) => measurement(day, 75));
  const result = weightPlot(points);
  assert.deepEqual(result.coords, [
    { x: 8, y: 66 },
    { x: 79, y: 66 },
    { x: 292, y: 66 },
  ]);
  assert.equal(result.span, 4);
  assert.deepEqual(result.ticks, [75.5, 75, 74.5]);
  assert.deepEqual(weightPlot([points[0]]).coords, [{ x: 150, y: 66 }]);
});
