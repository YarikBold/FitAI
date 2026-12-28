import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { animate } from 'motion/react';

type Pull = {
  id: number;
  start: number;
  last: number;
  time: number;
  velocity: number;
  height: number;
  threshold: number;
  limit: number;
  origin: number;
  distance: number;
  effect?: Animation;
};

// The top edge travels with the grip. The foot follows more slowly, so the
// glass squeezes vertically and narrows slightly instead of moving as a block.
function shape(y: number, height: number) {
  const lag = y * 0.72;
  return {
    translate: `0px ${y - lag / 2}px`,
    scale: `${1 - (y / height) * 0.26} ${1 - lag / height}`,
    borderRadius: `${34 + y * 0.16}px ${34 + y * 0.16}px ${34 + y * 0.04}px ${34 + y * 0.04}px`,
  };
}

export function useGlassPull(timeline: RefObject<Animation[]>, close: () => void) {
  const pull = useRef<Pull | null>(null);
  const spring = useRef<ReturnType<typeof animate> | null>(null);
  useLayoutEffect(() => () => spring.current?.stop(), []);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || pull.current) return;
    const target = e.target as Element;
    if (target.closest('button,input,textarea,select,a,[role=button]')) return;
    const handle = target.closest(
      '.fit-grab, .fit-sheet > .fit-between, .fit-entry-form > .fit-between, .fit-entry-content > .fixed > div > div:first-child',
    );
    if (!handle) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const height = e.currentTarget.offsetHeight;
    const limit = Math.min(196, height * 0.43);
    // Catch the sheet during its rebound, even if the user holds still.
    const surface = timeline.current[0];
    const held = surface?.id === 'glass-pull' && surface.currentTime != null ? surface : undefined;
    if (held) spring.current?.stop();
    const origin = held ? Number(held.currentTime) - limit : 0;
    pull.current = {
      id: e.pointerId,
      start: e.clientY,
      last: e.clientY,
      time: e.timeStamp,
      velocity: 0,
      height,
      threshold: Math.min(100, Math.max(72, height * 0.23)),
      limit,
      origin,
      distance: origin,
      effect: held,
    };
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const p = pull.current;
    if (!p || p.id !== e.pointerId) return;
    const dy = e.clientY - p.start;
    const dt = e.timeStamp - p.time;
    if (dt > 0) {
      p.velocity = dt > 100 ? 0 : (e.clientY - p.last) / dt;
      p.last = e.clientY;
      p.time = e.timeStamp;
    }
    if (!p.effect) {
      if (dy < 2 || !timeline.current.length || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
      const card = e.currentTarget;
      const previous = timeline.current[0];
      if (previous.id !== 'glass-pull') timeline.current.forEach((a) => a.finish());
      previous.cancel();
      const effect = card.animate([shape(-p.limit, p.height), shape(p.limit, p.height)], {
        duration: 2 * p.limit,
        fill: 'both',
        id: 'glass-pull',
      });
      effect.pause();
      timeline.current[0] = p.effect = effect;
    }
    // Resistance grows only on long pulls. One millisecond represents one pixel.
    const linear = Math.min(50, p.limit * 0.5);
    const room = p.limit - linear;
    const y = Math.max(-12, dy + p.origin);
    p.distance = y <= linear ? y : linear + room * Math.tanh((y - linear) / room);
    p.effect.currentTime = p.limit + p.distance;
    e.currentTarget.toggleAttribute('data-pull-ready', dy >= p.threshold);
  }

  function release(e: PointerEvent<HTMLDivElement>) {
    const p = pull.current;
    if (!p || p.id !== e.pointerId) return;
    pull.current = null;
    e.currentTarget.removeAttribute('data-pull-ready');
    const dy = e.clientY - p.start;
    const velocity = e.timeStamp - p.time > 80 ? 0 : p.velocity;
    if (e.type === 'pointerup' && (dy >= p.threshold || (dy >= 56 && velocity > 0.85))) {
      close();
      return;
    }
    const effect = p.effect;
    if (!effect) return;
    spring.current = animate(p.distance, 0, {
      type: 'spring',
      stiffness: 330,
      damping: 17,
      mass: 0.88,
      velocity: Math.max(-380, Math.min(260, velocity * 1000)),
      onUpdate: (y) => {
        if (timeline.current[0] === effect) effect.currentTime = p.limit + y;
      },
      onComplete: () => effect.cancel(),
    });
  }

  return {
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
}
