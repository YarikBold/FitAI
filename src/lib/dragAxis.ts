// The sheet and its horizontal controls must agree on who owns the first
// deliberate movement. The owner keeps the gesture until release.
export function dragAxis(dx: number, dy: number) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return null;
  return Math.abs(dy) > Math.abs(dx) * 1.15 ? 'vertical' : 'horizontal';
}
