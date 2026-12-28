import { useLayoutEffect, useMemo, type CSSProperties } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { reducedMotion, spring, useDockDrag, useLiquidLens, type LiquidLens } from '../hooks/useLiquidLens';

type LensItem = { id: string; label: string; Icon: LucideIcon };
export function GlassLens({ lens, items }: { lens: LiquidLens; items: readonly LensItem[] }) {
  const centre = 50 - 50 / items.length;
  const reflection = useTransform(lens.x, (x) => (centre - parseFloat(x)) * 0.65 + '%');
  return (
    <motion.span aria-hidden="true" className="fit-nav-track fit-lens" style={{ x: lens.x, y: lens.lift }}>
      <motion.span
        className="fit-lens-cell"
        style={{ scaleX: lens.width, scaleY: lens.height, rotate: lens.tilt }}
      >
        <motion.span className="fit-lens-window" style={{ borderRadius: lens.curve }}>
          <span className="fit-lens-zoom">
            <motion.span className="fit-lens-strip" style={{ x: lens.refraction }}>
              {items.map(({ id, Icon, label }) => (
                <span key={id} className={id === 'add' ? 'fit-lens-add' : 'fit-lens-item'}>
                  <Icon aria-hidden="true" />
                  {id !== 'add' && <span data-label={label} />}
                </span>
              ))}
            </motion.span>
          </span>
          <motion.span className="fit-lens-reflection" style={{ x: reflection }} />
        </motion.span>
      </motion.span>
    </motion.span>
  );
}

interface Props {
  label: string;
  items: readonly (readonly [string, LucideIcon])[];
  active: number;
  onSelect: (index: number) => void;
}

export function GlassSwitch({ label, items, active, onSelect }: Props) {
  const count = items.length;
  const stops = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  const position = useMotionValue(active);
  const lens = useLiquidLens(position, count);
  const nav = useDockDrag(active, position, lens.lift, onSelect, stops, false);
  const x = useTransform(position, (n) => (n * 100) / count + '%');
  useLayoutEffect(() => {
    if (reducedMotion()) position.jump(active);
    else animate(position, active, spring);
  }, [active, position]);

  return (
    <nav
      ref={nav}
      className="glass-switch"
      aria-label={label}
      data-no-swipe
      data-count={count}
      style={{ '--segments': count } as CSSProperties}
    >
      <motion.span className="fit-nav-track" aria-hidden="true" style={{ x }}>
        <span className="glass-selection" />
      </motion.span>
      <GlassLens lens={lens} items={items.map(([label, Icon], i) => ({ id: String(i), label, Icon }))} />
      {items.map(([name, Icon], i) => (
        <button key={i} data-glass-item type="button" aria-pressed={i === active} onClick={() => onSelect(i)}>
          <Icon aria-hidden="true" />
          <span>{name}</span>
        </button>
      ))}
    </nav>
  );
}
