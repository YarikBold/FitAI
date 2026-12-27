import { useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue, useTransform } from 'motion/react';
import { diaryTabs, type DiaryTab } from '../components/BottomSheet';

const stops = [0, 20, 60, 80]; // The centre slot belongs to the add action.
const spring = { type: 'spring', stiffness: 460, damping: 34, mass: 0.85 } as const;

export function useTabSwipe(
  tab: DiaryTab,
  select: (next: DiaryTab) => void,
  disabled: boolean,
  reduce: boolean,
) {
  const panel = useRef<HTMLElement>(null);
  const index = diaryTabs.indexOf(tab);
  const position = useMotionValue(stops[index]);
  const highlight = useTransform(position, (n) => n + '%');
  const latest = useRef(select);
  useLayoutEffect(() => {
    latest.current = select;
  });
  useLayoutEffect(() => {
    if (reduce) position.jump(stops[index]);
    else animate(position, stops[index], spring);
    const main = panel.current;
    if (!main || disabled) return;
    let gesture:
      { x: number; y: number; id: number; time: number; width: number; dragging: boolean } | undefined;
    let swallow = false;
    let resetTimer: number | undefined;
    function start(e: TouchEvent) {
      if (e.touches.length !== 1) {
        cancel();
        return;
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
      gesture = {
        x: t.clientX,
        y: t.clientY,
        id: t.identifier,
        time: e.timeStamp,
        width: main!.clientWidth,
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
        position.stop();
        main!.dataset.swiping = 'true';
      }
      e.preventDefault();
      if (reduce) return;
      const next = index - Math.sign(dx);
      const ratio = Math.min(1, Math.abs(dx) / (g.width * 0.65));
      const delta = (stops[next] ?? stops[index]) - stops[index];
      position.set(stops[index] + delta * ratio);
      const shift = delta ? Math.sign(dx) * Math.min(Math.abs(dx) * 0.68, g.width * 0.42) : dx * 0.08;
      main!.style.setProperty('--swipe-x', shift + 'px');
      main!.dataset.peek = dx < 0 ? 'next' : 'prev';
      main!.style.setProperty('--swipe-opacity', String(1 - (delta ? ratio * 0.4 : 0)));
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
        next && (distance >= Math.min(g.width * 0.23, 104) || (distance >= 34 && velocity > 0.45));
      if (e?.cancelable) e.preventDefault();
      if (e) {
        swallow = true;
        clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          swallow = false;
        }, 350);
      }
      clearStyles();
      if (commit) latest.current(next);
      else if (!reduce) animate(position, stops[index], spring);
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
      main!.style.removeProperty('--swipe-x');
      main!.style.removeProperty('--swipe-opacity');
    }
    main.addEventListener('touchstart', start, { passive: true });
    main.addEventListener('touchmove', move, { passive: false });
    main.addEventListener('touchend', finish, { passive: false });
    main.addEventListener('touchcancel', cancel);
    main.addEventListener('click', click, true);
    window.addEventListener('blur', cancel);
    return () => {
      clearTimeout(resetTimer);
      clearStyles();
      main.removeEventListener('touchstart', start);
      main.removeEventListener('touchmove', move);
      main.removeEventListener('touchend', finish);
      main.removeEventListener('touchcancel', cancel);
      main.removeEventListener('click', click, true);
      window.removeEventListener('blur', cancel);
    };
  }, [index, disabled, reduce, position]);
  return { panel, highlight };
}
