import { useLayoutEffect, useRef } from 'react';
import {
  animate,
  useMotionValue,
  useTransform,
  useSpring,
  useVelocity,
  type MotionValue,
} from 'motion/react';
import { diaryTabs, type DiaryTab } from '../components/BottomSheet';

// In units of one button. The central slot is an action, never a destination.
const stops = [0, 1, 3, 4];
const spring = { type: 'spring', stiffness: 395, damping: 32, mass: 0.82 } as const;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useDockDrag(
  index: number,
  position: MotionValue<number>,
  lift: MotionValue<number>,
  select: (next: DiaryTab) => void,
  disabled: boolean,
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
    const items = Array.from(nav.querySelectorAll<HTMLElement>('.fit-nav-item'));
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
      const step = (last.left + last.width / 2 - first.left - first.width / 2) / 4;
      if (step <= 0) return;
      const button = e.target instanceof Element ? e.target.closest('button') : null;
      button?.setPointerCapture(e.pointerId);
      clearTimeout(release.current);
      delete nav!.dataset.lifted;
      if (!reduce && button?.matches('.fit-nav-item')) {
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
        // A thumb naturally arcs up a little before travelling across the bar.
        if (Math.abs(e.clientX - d.x) < 5 && Math.abs(e.clientY - d.y) < 20) return;
        swallow.current = true;
        if (Math.abs(e.clientY - d.y) > Math.max(19, Math.abs(e.clientX - d.x) * 1.6)) {
          finish();
          return;
        }
        d.moving = true;
        position.stop();
        nav!.setPointerCapture(e.pointerId);
        nav!.dataset.dragging = 'true';
        if (!reduce) nav!.dataset.lifted = 'true';
      }
      const slot = Math.min(4, Math.max(0, (e.clientX - d.origin) / d.step));
      const target = slot < 0.5 ? 0 : slot < 2 ? 1 : slot < 3.5 ? 2 : 3;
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
      // Keep the first rebound visible after release. A new press takes over immediately.
      const hold = d.moving ? 165 : 145 - (performance.now() - d.started);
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
      if (commit && d.target !== index) latest.current(diaryTabs[d.target]);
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
  }, [index, position, lift, disabled]);
  return dock;
}

// Keep hit testing on the finger. Only the glass has inertia: its trailing edge
// lags, catches up and carries past the finger when the direction reverses.
function useLiquidLens(position: MotionValue<number>) {
  const tail = useSpring(position, { stiffness: 255, damping: 12, mass: 0.72 });
  const bend = useTransform(() => Math.tanh((position.get() - tail.get()) * 1.45));
  const centre = useTransform(() => position.get() - bend.get() * 0.19);
  const speed = useVelocity(position);
  const impulse = useTransform(speed, (v) => Math.min(Math.abs(v) / 10, 1));
  const ripple = useSpring(impulse, { stiffness: 340, damping: 10, mass: 0.59 });
  const lift = useSpring(0, { stiffness: 325, damping: 14, mass: 0.58 });
  return {
    x: useTransform(centre, (n) => n * 20 + '%'),
    lift,
    refraction: useTransform(centre, (n) => -(n + 0.5) * 20 + '%'),
    width: useTransform(() => 1 + 0.22 * ripple.get() + Math.abs(bend.get()) * 0.09),
    height: useTransform(ripple, (n) => 1 - n * 0.19),
    tilt: useTransform(bend, (n) => -5 * n),
    curve: useTransform(bend, (n) => {
      const a = 48 + n * 11;
      const b = 48 - n * 11;
      return `${a}% ${b}% ${a}% ${b}% / ${b}% ${a}% ${b}% ${a}%`;
    }),
  };
}

export type LiquidLens = ReturnType<typeof useLiquidLens>;

export function useTabSwipe(
  tab: DiaryTab,
  select: (next: DiaryTab) => void,
  preview: (next?: DiaryTab) => void,
  disabled: boolean,
) {
  const panel = useRef<HTMLElement>(null);
  const index = diaryTabs.indexOf(tab);
  const position = useMotionValue(stops[index]);
  const highlight = useTransform(position, (n) => n * 20 + '%');
  const lens = useLiquidLens(position);
  const dock = useDockDrag(index, position, lens.lift, select, disabled);
  const latest = useRef(select);
  const previous = useRef(index);
  const landed = useRef<DiaryTab | undefined>(undefined);
  useLayoutEffect(() => {
    latest.current = select;
  });
  useLayoutEffect(() => {
    const main = panel.current;
    const nav = dock.current;
    if (!main || !nav) return;
    const direction = Math.sign(index - previous.current);
    previous.current = index;
    let reduce = reducedMotion();
    if (reduce) position.jump(stops[index]);
    else animate(position, stops[index], spring);
    // A committed swipe is already at its destination. Only taps need an entrance.
    const arrival =
      direction && !reduce && landed.current !== tab
        ? main.querySelector<HTMLElement>('.fit-page:not([inert])')?.animate(
            [
              { transform: 'translate3d(' + direction * 38 + 'px,0,0)', opacity: 0.5 },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 320, easing: 'cubic-bezier(.16,.85,.23,1)' },
          )
        : undefined;
    landed.current = undefined;
    if (disabled) return;
    let gesture:
      { x: number; y: number; id: number; time: number; width: number; dragging: boolean } | undefined;
    let swallow = false;
    let resetTimer: number | undefined;
    let frame = 0;
    let shown = index;
    let offset = 0;
    let settling: ReturnType<typeof animate> | undefined;
    let committing = false;
    function start(e: TouchEvent) {
      if (e.touches.length !== 1) {
        cancel();
        return;
      }
      if (committing || nav!.hasAttribute('data-dragging')) return;
      if (settling) {
        settling.stop();
        settling = undefined;
        clearStyles();
        position.jump(stops[index]);
        preview(undefined);
      }
      const t = e.touches[0];
      const selection = window.getSelection();
      if (
        t.clientX < 18 ||
        t.clientX > innerWidth - 18 ||
        !(e.target instanceof Element) ||
        e.target.closest(
          'input,textarea,select,[contenteditable=true],[role=slider],dialog,.fixed,.recharts-wrapper,[data-no-swipe]',
        ) ||
        document.querySelector('dialog[open],.fixed.inset-0') ||
        (selection?.type === 'Range' && main!.contains(selection.anchorNode))
      )
        return;
      swallow = false;
      // Keep the gesture intact even if iOS dispatches a media change during a swipe.
      reduce = reducedMotion();
      gesture = {
        x: t.clientX,
        y: t.clientY,
        id: t.identifier,
        time: e.timeStamp,
        width: main!.parentElement!.clientWidth,
        dragging: false,
      };
    }
    function move(e: TouchEvent) {
      const g = gesture;
      if (!g) return;
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.identifier !== g.id || !e.cancelable) {
        cancel();
        return;
      }
      const dx = t.clientX - g.x,
        dy = t.clientY - g.y;
      if (!g.dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.35) {
          gesture = undefined;
          return;
        }
        g.dragging = true;
        if (!reduce) {
          arrival?.cancel();
          position.stop();
          main!.dataset.swiping = 'true';
          nav!.dataset.paging = 'true';
          main!.style.setProperty('--swipe-top', window.scrollY + 'px');
        }
      }
      e.preventDefault();
      if (reduce) return;
      const next = index - Math.sign(dx);
      const target = diaryTabs[next] ? next : index;
      if (target !== shown) {
        shown = target;
        main!.dataset.peek = dx < 0 ? 'next' : 'prev';
        preview(target === index ? undefined : diaryTabs[target]);
      }
      offset = target === index ? dx * 0.1 : Math.sign(dx) * Math.min(g.width, Math.abs(dx));
      if (!frame) frame = requestAnimationFrame(() => paint(offset, g.width));
    }
    // Move one composited track. No layout reads or React updates per frame.
    function paint(x: number, width: number) {
      frame = 0;
      main!.style.transform = 'translate3d(' + x + 'px,0,0)';
      position.set(stops[index] + (stops[shown] - stops[index]) * (Math.abs(x) / width));
    }
    function finish(e?: TouchEvent) {
      const g = gesture;
      gesture = undefined;
      if (!g?.dragging) return;
      const t = e?.changedTouches[0];
      const dx = t && t.identifier === g.id ? t.clientX - g.x : 0;
      const distance = Math.abs(dx);
      const velocity = distance / Math.max(1, (e?.timeStamp ?? 0) - g.time);
      const next = diaryTabs[index - Math.sign(dx)];
      const commit =
        next &&
        (reduce || next === diaryTabs[shown]) &&
        (distance >= Math.min(g.width * 0.24, 104) || (distance >= 32 && velocity > 0.42));
      if (e?.cancelable) e.preventDefault();
      if (e) {
        swallow = true;
        clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          swallow = false;
        }, 350);
      }
      cancelAnimationFrame(frame);
      frame = 0;
      if (reduce) {
        if (commit) latest.current(next);
        return;
      }
      const end = commit ? Math.sign(dx) * g.width : 0;
      committing = !!commit;
      const remaining = Math.abs(end - offset) / g.width;
      const done = () => {
        settling = undefined;
        if (commit) {
          landed.current = next;
          latest.current(next);
          // The layout effect resets the track in the same paint as the new active tab.
        } else clearStyles();
        preview(undefined);
      };
      if (!e || remaining < 0.005) {
        paint(end, g.width);
        done();
        return;
      }
      settling = animate(offset, end, {
        duration: 0.13 + remaining * (velocity > 0.8 ? 0.1 : 0.19),
        ease: [0.2, 0.78, 0.24, 1],
        onUpdate: (x) => paint(x, g.width),
        onComplete: done,
      });
    }
    function cancel() {
      finish();
    }
    function click(e: MouseEvent) {
      if (swallow && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        swallow = false;
      }
    }
    function clearStyles() {
      delete main!.dataset.swiping;
      delete main!.dataset.peek;
      delete nav!.dataset.paging;
      main!.style.removeProperty('transform');
      main!.style.removeProperty('--swipe-top');
      shown = index;
    }
    main.addEventListener('touchstart', start, { passive: true });
    main.addEventListener('touchmove', move, { passive: false });
    main.addEventListener('touchend', finish, { passive: false });
    main.addEventListener('touchcancel', cancel);
    main.addEventListener('click', click, true);
    window.addEventListener('blur', cancel);
    return () => {
      arrival?.cancel();
      settling?.stop();
      cancelAnimationFrame(frame);
      if (shown !== index) preview(undefined);
      clearTimeout(resetTimer);
      clearStyles();
      main.removeEventListener('touchstart', start);
      main.removeEventListener('touchmove', move);
      main.removeEventListener('touchend', finish);
      main.removeEventListener('touchcancel', cancel);
      main.removeEventListener('click', click, true);
      window.removeEventListener('blur', cancel);
    };
  }, [index, tab, disabled, position, dock, preview]);
  return { panel, dock, highlight, lens };
}
