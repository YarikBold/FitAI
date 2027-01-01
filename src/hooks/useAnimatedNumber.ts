import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
export function useAnimatedNumber(target: number) {
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState(target);
  useEffect(() => {
    if (reduced || current === target) {
      setCurrent(target);
      return;
    }
    let frame: number;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / 390));
      setCurrent(t === 1 ? target : Math.round(current + (target - current) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);
  return current;
}
