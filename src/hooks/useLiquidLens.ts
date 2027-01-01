import { useLayoutEffect, useRef } from 'react';
import { animate, useTransform, useSpring, useVelocity, type MotionValue } from 'motion/react';
import { dragAxis } from '../lib/dragAxis';
export const spring = { type: 'spring', stiffness: 395, damping: 32, mass: 0.82 } as const;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useDockDrag(
  index: number,
  position: MotionValue<number>,
  lift: MotionValue<number>,
  select: (next: number) => void,
  stops: readonly number[],
  disabled: boolean,
  edge?: MotionValue<number>,
) {
  const dock = useRef<HTMLElement>(null);
  const swallow = useRef(false);
  const release = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => clearTimeout(release.current), []);
  const latest = useRef(select);
  useLayoutEffect(() => {
    latest.current = select;
  });
  useLayoutEffect(() => {
    const nav = dock.current;
    if (!nav || disabled) return;
    const items = Array.from(nav.querySelectorAll<HTMLElement>('[data-glass-item]'));
    const inEditor = !!nav.closest('.diary-editor');
    const end = stops[stops.length - 1];
    let reduce = false;
    let drag:
      | {
          id: number;
          x: number;
          y: number;
          origin: number;
          step: number;
          started: number;
          moving: boolean;
          target: number;
        }
      | undefined;

    function start(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || drag || nav!.hasAttribute('data-paging')) return;
      swallow.current = false;
      reduce = reducedMotion();
      const first = items[0].getBoundingClientRect();
      const last = items[items.length - 1].getBoundingClientRect();
      const step = (last.left + last.width / 2 - first.left - first.width / 2) / end;
      if (step <= 0) return;
      const button = e.target instanceof Element ? e.target.closest('button') : null;
      (button ?? nav!).setPointerCapture(e.pointerId);
      clearTimeout(release.current);
      delete nav!.dataset.lifted;
      if (!reduce && button?.matches('[data-glass-item]')) {
        nav!.dataset.lifted = 'true';
        const pressed = items.indexOf(button);
        if (pressed !== index) animate(position, stops[pressed], spring);
      }
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        origin: first.left + first.width / 2,
        step,
        started: performance.now(),
        moving: false,
        target: index,
      };
    }
    function track(e: PointerEvent) {
      const d = drag;
      if (!d || e.pointerId !== d.id) return;
      if (!d.moving) {
        const dx = Math.abs(e.clientX - d.x);
        const dy = Math.abs(e.clientY - d.y);
        // The bottom dock allows a wider arc than a switch inside a sheet.
        const axis = dragAxis(dx, dy);
        if (inEditor ? !axis : dx < 5 && dy < 20) return;
        swallow.current = true;
        if (inEditor ? axis === 'vertical' : dy > Math.max(19, dx * 1.6)) {
          finish();
          return;
        }
        d.moving = true;
        position.stop();
        nav!.setPointerCapture(e.pointerId);
        nav!.dataset.dragging = 'true';
        if (!reduce) nav!.dataset.lifted = 'true';
      }
      const raw = (e.clientX - d.origin) / d.step;
      const slot = Math.min(end, Math.max(0, raw));
      // Only the dock stretches. Hit testing and the selection stay on real tabs.
      if (!reduce) edge?.set(Math.tanh((raw - slot) * 1.55));
      const target = stops.reduce(
        (best, slotAt, i) => (Math.abs(slot - slotAt) < Math.abs(slot - stops[best]) ? i : best),
        0,
      );
      // A little hysteresis keeps the label stable at a boundary.
      if (Math.abs(slot - stops[target]) + 0.1 < Math.abs(slot - stops[d.target])) {
        delete items[d.target].dataset.hovered;
        d.target = target;
      }
      items[d.target].dataset.hovered = 'true';
      if (!reduce) lift.set(4 * Math.tanh((e.clientY - d.y) / 32));
      position.set(reduce ? stops[d.target] : slot);
    }
    function finish(e?: PointerEvent) {
      const d = drag;
      if (!d || (e && d.id !== e.pointerId)) return;
      if (d.moving && e?.type === 'pointerup') track(e);
      drag = undefined;
      lift.set(0);
      edge?.set(0);
      // Keep the first rebound visible after release. A new press takes over immediately.
      const elapsed = performance.now() - d.started;
      const hold = nav!.hasAttribute('data-count') ? 105 - elapsed : d.moving ? 165 : 145 - elapsed;
      if (e?.type === 'pointerup' && hold > 0 && nav!.dataset.lifted) {
        release.current = window.setTimeout(() => delete nav!.dataset.lifted, hold);
      } else {
        delete nav!.dataset.lifted;
      }
      if (!d.moving) {
        // A click selecting another tab will retarget this spring during the same frame.
        if (!reduce && position.get() !== stops[index]) animate(position, stops[index], spring);
        return;
      }
      delete nav!.dataset.dragging;
      delete items[d.target].dataset.hovered;
      const commit = e?.type === 'pointerup' && Math.abs(e.clientY - d.y) < 86;
      if (commit && d.target !== index) latest.current(d.target);
      else if (reduce) position.jump(stops[index]);
      else animate(position, stops[index], spring);
    }
    function lost(e: PointerEvent) {
      // iOS implicitly captures the original button before capture moves to the dock.
      if (e.target === nav || !drag?.moving) finish(e);
    }
    function click(e: MouseEvent) {
      if (swallow.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        swallow.current = false;
      }
    }
    const cancel = () => finish();
    nav.addEventListener('pointerdown', start);
    nav.addEventListener('pointermove', track);
    nav.addEventListener('pointerup', finish);
    nav.addEventListener('pointercancel', finish);
    nav.addEventListener('lostpointercapture', lost);
    nav.addEventListener('click', click, true);
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    return () => {
      cancel();
      nav.removeEventListener('pointerdown', start);
      nav.removeEventListener('pointermove', track);
      nav.removeEventListener('pointerup', finish);
      nav.removeEventListener('pointercancel', finish);
      nav.removeEventListener('lostpointercapture', lost);
      nav.removeEventListener('click', click, true);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancel);
    };
  }, [index, position, lift, disabled, stops, edge]);
  return dock;
}

// Keep hit testing on the finger. Only the glass has inertia: its trailing edge
// lags, catches up and carries past the finger when the direction reverses.
export function useLiquidLens(position: MotionValue<number>, count: number) {
  const edge = useSpring(0, { stiffness: 540, damping: 24, mass: 0.48 });
  const tension = useTransform(edge, Math.abs);
  const tail = useSpring(position, { stiffness: 255, damping: 12, mass: 0.72 });
  const bend = useTransform(() => Math.tanh((position.get() - tail.get()) * 1.45));
  const centre = useTransform(() => position.get() - bend.get() * 0.19 + edge.get() * 0.17);
  const speed = useVelocity(position);
  const impulse = useTransform(speed, (v) => Math.min(Math.abs(v) / 10, 1));
  const ripple = useSpring(impulse, { stiffness: 340, damping: 10, mass: 0.59 });
  const lift = useSpring(0, { stiffness: 325, damping: 14, mass: 0.58 });
  return {
    edge,
    drift: useTransform(edge, (n) => n * 5.5),
    x: useTransform(centre, (n) => n * (100 / count) + '%'),
    lift,
    // Let the magnified icon follow most of the pull so it stays inside the glass.
    refraction: useTransform(() => -(centre.get() + 0.5 - edge.get() * 0.11) * (100 / count) + '%'),
    width: useTransform(
      () =>
        1 + (0.22 * ripple.get() + Math.abs(bend.get()) * 0.09) * (1 - tension.get()) - 0.19 * tension.get(),
    ),
    height: useTransform(() => 1 - ripple.get() * 0.19 - tension.get() * 0.065),
    tilt: useTransform(bend, (n) => -5 * n),
    curve: useTransform(bend, (n) => {
      const a = 48 + n * 11;
      const b = 48 - n * 11;
      return `${a}% ${b}% ${a}% ${b}% / ${b}% ${a}% ${b}% ${a}%`;
    }),
  };
}

export type LiquidLens = ReturnType<typeof useLiquidLens>;
