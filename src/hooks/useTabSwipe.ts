import { useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue, useTransform } from 'motion/react';
import { useDockDrag, useLiquidLens, spring, reducedMotion } from './useLiquidLens';
import { diaryTabs, type DiaryTab } from '../components/BottomSheet';

// In units of one button. The central slot is an action, never a destination.
const stops = [0, 1, 3, 4];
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
  const lens = useLiquidLens(position, 5);
  const dock = useDockDrag(
    index,
    position,
    lens.lift,
    (i) => select(diaryTabs[i]),
    stops,
    disabled,
    lens.edge,
  );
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
