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
    const menu = source.closest<HTMLElement>('.fit-sheet')!;
    // Sample the painted pose before cancelling. A drag, fast back or interrupted
    // opening must start the return here, not at either end of the old timeline.
    const state = timeline.current[0]?.playState;
    const dragged = state === 'paused';
    const style = getComputedStyle(card);
    const pose = closing && {
      translate: style.translate,
      scale: style.scale,
      borderRadius: style.borderRadius,
      glass: Number(style.opacity),
      text: Number(getComputedStyle(content).opacity),
      menu: Number(getComputedStyle(menu).opacity),
    };
    // At rest the card has identity transforms. Batch all layout reads before
    // changing effects, except when an in-flight transform must be removed.
    const cancel = () => timeline.current.forEach((effect) => effect.cancel());
    if (state !== 'finished') cancel();
    const from = source.getBoundingClientRect();
    const to = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const radius = parseFloat(getComputedStyle(source).borderTopLeftRadius);
    if (state === 'finished') cancel();
    const tile = {
      translate: `${dx}px ${dy}px`,
      scale: `${from.width / to.width} ${from.height / to.height}`,
      borderRadius: `${(100 * radius) / from.width}% / ${(100 * radius) / from.height}%`,
    };
    const options = { duration, fill: 'both' } as const;
    if (pose) {
      // The glass dissolves over the original button for the last half of the
      // journey. Fully reveal the menu before unmounting the editor.
      const back = { ...options, duration: dragged ? 345 : 450 };
      const surface = card.animate(
        [
          {
            translate: pose.translate,
            scale: pose.scale,
            borderRadius: pose.borderRadius,
            easing: dragged ? 'cubic-bezier(.15,.55,.24,1)' : 'cubic-bezier(.32,.08,.23,1)',
          },
          tile,
        ],
        back,
      );
      timeline.current = [
        surface,
        card.animate(
          [
            { opacity: pose.glass },
            { opacity: pose.glass, offset: 0.4, easing: 'ease-in-out' },
            { opacity: 0 },
          ],
          back,
        ),
        content.animate(
          [{ opacity: pose.text, easing: 'ease-in-out' }, { opacity: 0, offset: 0.6 }, { opacity: 0 }],
          back,
        ),
        menu.animate(
          [
            { opacity: pose.menu, easing: 'cubic-bezier(.36,0,.24,1)' },
            { opacity: 1, offset: 0.9 },
            { opacity: 1 },
          ],
          back,
        ),
      ];
      surface.onfinish = complete;
      return () => {
        surface.onfinish = null;
      };
    }

    timeline.current = [
      card.animate(
        [
          { ...tile, easing: 'cubic-bezier(.32,.23,.22,1)' },
          {
            offset: 0.68,
            translate: `${-dx * 0.018}px ${-dy * 0.018}px`,
            scale: '1.012 1.016',
            borderRadius: '33px',
            easing: 'cubic-bezier(.18,.8,.24,1)',
          },
          { translate: '0px 0px', scale: '1 1', borderRadius: '34px' },
        ],
        options,
      ),
      card.animate([{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1 }], options),
      content.animate(
        [{ opacity: 0 }, { opacity: 0, offset: 0.14 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }],
        options,
      ),
      menu.animate(
        [{ opacity: 1, easing: 'ease-in-out' }, { opacity: 0, offset: 0.48 }, { opacity: 0 }],
        options,
      ),
    ];
  }, [source, closing, complete, duration]);
  useLayoutEffect(() => () => timeline.current.forEach((effect) => effect.cancel()), []);
  return { panel, timeline };
}
