// Angles increase clockwise from twelve o'clock. Use a continuous angle across
// the seam so moving a little past the limit never jumps to the opposite end.
export function dialAngle(dx: number, dy: number, reference: number) {
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return angle + 360 * Math.round((reference - angle) / 360);
}

export function dialValue(angle: number, start: number, end: number, min: number, max: number, step: number) {
  const raw = min + ((angle - start) / (end - start)) * (max - min);
  const rounded = min + Math.round((raw - min) / step) * step;
  // Even a custom step goal that isn't a multiple of the increment is selectable.
  if (Math.abs(raw - max) < Math.abs(raw - rounded)) return max;
  return Math.max(min, Math.min(max, rounded));
}

export function stepIncrement(target: number) {
  return target >= 5000 ? 100 : target >= 1000 ? 50 : target >= 100 ? 10 : 1;
}
