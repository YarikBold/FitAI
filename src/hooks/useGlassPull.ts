import { useLayoutEffect, useRef, type RefObject } from 'react';
import { animate } from 'motion/react';
import { dragAxis } from '../lib/dragAxis';

type Pull = {
  id: number;
  x: number;
  start: number;
  pulling: boolean;
  touch: boolean;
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

// The top edge travels with the finger. The foot follows more slowly, so the
// glass squeezes vertically and narrows slightly instead of moving as a block.
function shape(y: number, height: number, round: boolean) {
  const lag = y * 0.72;
  return {
    translate: `0px ${y - lag / 2}px`,
    scale: `${1 - (y / height) * 0.26} ${1 - lag / height}`,
    ...(round && {
      borderRadius: `${34 + y * 0.16}px ${34 + y * 0.16}px ${34 + y * 0.04}px ${34 + y * 0.04}px`,
    }),
  };
}

// Decide once per gesture. Reaching the top during an ordinary scroll must
// never turn that same scroll (or its momentum) into a dismissal.
function canPull(card: HTMLElement, target: Element, touch: boolean) {
  if (target.closest('select, input[type=range], [role=slider], [contenteditable=true]')) return false;
  const field = target.closest('input,textarea');
  if (field && (!touch || field === document.activeElement)) return false;
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el.scrollTop > 0.5) return false;
    if (el === card) break;
  }
  return true;
}

export function useGlassPull(
  ref: RefObject<HTMLElement | null>,
  close: () => void,
  timeline?: RefObject<Animation[]>,
  enabled = true,
) {
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useLayoutEffect(() => {
    const node = ref.current;
    // DiaryEditor is also used directly from the diary. Inside the + menu
    // only its outer glass card owns the gesture and the return animation.
    if (!node || !enabled || node.parentElement?.closest('.fit-entry-card')) return;
    const card = node;
    let pull: Pull | undefined;
    let spring: ReturnType<typeof animate> | undefined;
    let effect: Animation | undefined;
    let suppressClick = false;
    let exiting: Animation | undefined;

    function start(target: EventTarget | null, point: Touch | PointerEvent, time: number) {
      if (pull || exiting || card.inert || !(target instanceof Element)) return;
      suppressClick = false;
      const touch = 'identifier' in point;
      if (!canPull(card, target, touch)) return;
      pull = {
        id: touch ? point.identifier : point.pointerId,
        x: point.clientX,
        start: point.clientY,
        last: point.clientY,
        time,
        touch,
        pulling: false,
        velocity: 0,
        height: 0,
        threshold: 0,
        limit: 0,
        origin: 0,
        distance: 0,
      };
    }

    function beginPull(p: Pull) {
      p.pulling = true;
      suppressClick = true;
      p.height = card.offsetHeight;
      p.limit = Math.min(196, p.height * 0.43);
      p.threshold = Math.min(100, Math.max(72, p.height * 0.23));
      // A new pull may catch the glass in the middle of its rebound.
      spring?.stop();
      if (effect?.currentTime != null) {
        p.origin = Number(effect.currentTime) - p.limit;
        p.effect = effect;
      } else if (card.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const previous = timeline?.current[0];
        if (previous && previous.id !== 'glass-pull') timeline!.current.forEach((a) => a.finish());
        previous?.cancel();
        effect = card.animate([shape(-p.limit, p.height, !!timeline), shape(p.limit, p.height, !!timeline)], {
          duration: 2 * p.limit,
          fill: 'both',
          id: 'glass-pull',
        });
        effect.pause();
        if (timeline) timeline.current[0] = effect;
        p.effect = effect;
      }
    }

    function move(point: Touch | PointerEvent, event: TouchEvent | PointerEvent) {
      const p = pull;
      if (!p) return;
      const dy = point.clientY - p.start;
      if (!p.pulling) {
        const axis = dragAxis(point.clientX - p.x, dy);
        if (!axis) return;
        if (axis !== 'vertical' || dy < 0 || (p.touch && !event.cancelable)) {
          pull = undefined;
          return;
        }
        if (!p.touch) card.setPointerCapture(p.id);
        beginPull(p);
      }
      if (event.cancelable) event.preventDefault();
      const dt = event.timeStamp - p.time;
      if (dt > 0) {
        p.velocity = dt > 100 ? 0 : (point.clientY - p.last) / dt;
        p.last = point.clientY;
        p.time = event.timeStamp;
      }
      if (!p.effect) return;
      // Resistance grows only on long pulls. One millisecond represents one pixel.
      const linear = Math.min(50, p.limit * 0.5);
      const room = p.limit - linear;
      const y = Math.max(-12, dy + p.origin);
      p.distance = y <= linear ? y : linear + room * Math.tanh((y - linear) / room);
      p.effect.currentTime = p.limit + p.distance;
      card.toggleAttribute('data-pull-ready', dy >= p.threshold);
    }

    function finish(y?: number, time = 0) {
      const p = pull;
      pull = undefined;
      if (!p?.pulling) return;
      card.removeAttribute('data-pull-ready');
      const dy = (y ?? p.start) - p.start;
      const velocity = y == null || time - p.time > 80 ? 0 : p.velocity;
      const active = p.effect;
      if (dy >= p.threshold || (dy >= 56 && velocity > 0.85)) {
        if (timeline || !active) latest.current();
        else {
          // A standalone editor has no menu tile to morph back into.
          exiting = card.animate(
            [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: 'translateY(60px) scale(.94)' },
            ],
            { duration: 180, easing: 'ease-out', fill: 'forwards' },
          );
          exiting.onfinish = () => latest.current();
        }
        return;
      }
      if (!active) return;
      spring = animate(p.distance, 0, {
        type: 'spring',
        stiffness: 330,
        damping: 17,
        mass: 0.88,
        velocity: Math.max(-380, Math.min(260, velocity * 1000)),
        onUpdate: (value) => {
          active.currentTime = p.limit + value;
        },
        onComplete: () => {
          active.cancel();
          effect = undefined;
        },
      });
    }

    // Use a non-passive touchmove on the sheet only. WebKit can cancel pointer
    // events as soon as its native scroller takes over. Never cancel touchstart.
    function touchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return finish();
      start(e.target, e.touches[0], e.timeStamp);
    }
    function touchMove(e: TouchEvent) {
      if (!pull?.touch) return;
      if (e.touches.length !== 1 || e.touches[0].identifier !== pull.id) return finish();
      move(e.touches[0], e);
    }
    function touchEnd(e: TouchEvent) {
      if (!pull?.touch) return;
      const point = e.changedTouches[0];
      if (e.type === 'touchend' && point?.identifier === pull.id) finish(point.clientY, e.timeStamp);
      else finish();
    }
    function down(e: PointerEvent) {
      if (e.pointerType === 'touch' || !e.isPrimary || e.button !== 0) return;
      start(e.target, e, e.timeStamp);
    }
    function pointerMove(e: PointerEvent) {
      if (pull && !pull.touch && e.pointerId === pull.id) move(e, e);
    }
    function up(e: PointerEvent) {
      if (!pull || pull.touch || e.pointerId !== pull.id) return;
      if (e.type === 'pointerup') finish(e.clientY, e.timeStamp);
      else finish();
    }
    function click(e: MouseEvent) {
      if (!suppressClick || !e.detail) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
    function dragStart(e: DragEvent) {
      if (pull) e.preventDefault();
    }
    const cancel = () => finish();
    const ctrl = new AbortController();
    const { signal } = ctrl;
    card.addEventListener('touchstart', touchStart, { passive: true, signal });
    card.addEventListener('touchmove', touchMove, { passive: false, signal });
    card.addEventListener('touchend', touchEnd, { signal });
    card.addEventListener('touchcancel', touchEnd, { signal });
    card.addEventListener('pointerdown', down, { signal });
    card.addEventListener('dragstart', dragStart, { signal });
    window.addEventListener('pointermove', pointerMove, { signal });
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', up, { signal });
    window.addEventListener('blur', cancel, { signal });
    card.addEventListener('click', click, { capture: true, signal });
    return () => {
      ctrl.abort();
      spring?.stop();
      if (exiting) {
        exiting.onfinish = null;
        exiting.cancel();
      }
      if (!timeline) effect?.cancel();
    };
  }, [enabled, ref, timeline]);
}
