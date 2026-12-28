import { useLayoutEffect, useRef } from 'react';

// Each editor measures its own height. Closing can happen after the keyboard,
// a recipe result or an orientation change has resized it.
export function useEntryMorph(
  source: HTMLButtonElement,
  closing: boolean,
  complete: () => void,
  duration: number,
) {
  const panel = useRef<HTMLDivElement>(null);
  const timeline = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    const card = panel.current!;
    const content = card.querySelector<HTMLElement>('.fit-entry-content')!;
    if (!closing) card.focus({ preventScroll: true });
    if (!card.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (closing) complete();
      return;
    }
    const previous = timeline.current[0];
    const elapsed = previous?.currentTime;
    // Reverse a gesture in place. A settled card can skip the opening bounce
    // and start moving towards the tile as soon as the user dismisses it.
    const settled = closing && previous?.playState === 'finished';
    timeline.current.forEach((effect) => effect.cancel());
    const from = source.getBoundingClientRect();
    const to = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const options = { duration, fill: 'both' } as const;
    const geometry: Keyframe[] = [
      {
        translate: `${dx}px ${dy}px`,
        scale: `${from.width / to.width} ${from.height / to.height}`,
        borderRadius: `${Math.min(50, 2200 / from.width)}% / ${Math.min(50, 2200 / from.height)}%`,
        easing: settled ? 'cubic-bezier(.52,0,.7,.92)' : 'cubic-bezier(.32,.23,.22,1)',
      },
      {
        offset: 0.68,
        translate: `${-dx * 0.018}px ${-dy * 0.018}px`,
        scale: '1.012 1.016',
        borderRadius: '33px',
        easing: 'cubic-bezier(.18,.8,.24,1)',
      },
      { translate: '0px 0px', scale: '1 1', borderRadius: '34px' },
    ];
    const surface = card.animate(settled ? [geometry[0], geometry[2]] : geometry, options);
    const glass = card.animate([{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1 }], options);
    const fade = content.animate(
      [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: settled ? 0.3 : 0.14 },
        { opacity: 1, offset: settled ? 0.85 : 0.5 },
        { opacity: 1 },
      ],
      options,
    );
    timeline.current = [surface, glass, fade];
    if (closing) {
      for (const effect of timeline.current) {
        effect.currentTime = typeof elapsed === 'number' ? Math.max(1, elapsed) : duration;
        effect.playbackRate = -1.45;
        effect.play();
      }
      surface.onfinish = complete;
    }
    return () => {
      surface.onfinish = null;
    };
  }, [source, closing, complete, duration]);
  useLayoutEffect(() => () => timeline.current.forEach((effect) => effect.cancel()), []);
  return { panel, timeline };
}
