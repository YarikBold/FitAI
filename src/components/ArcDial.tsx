import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import { dialAngle, dialValue, stepIncrement } from '../lib/arcDial';

const faces = {
  steps: { width: 296, height: 174, cx: 148, cy: 144, radius: 115, start: -90, end: 90, min: 0 },
  hours: { width: 132, height: 132, cx: 66, cy: 66, radius: 50, start: 120, end: 360, min: 8 },
};

type Drag = {
  id: number;
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  scaleX: number;
  scaleY: number;
  reference: number;
  initial: number;
  current: number;
  moved: boolean;
};

type Props = {
  mode: keyof typeof faces;
  value: number;
  max: number;
  onChange: (value: number) => void;
};

export function ArcDial({ mode, value, max, onChange }: Props) {
  const gradient = useId().replace(/:/g, '');
  const hours = mode === 'hours';
  const { width, height, cx, cy, radius, start, end, min } = faces[mode];
  const step = hours ? 1 : stepIncrement(max);
  const selected = Math.min(max, Math.max(min, value));
  const snapped = start + ((end - start) * (selected - min)) / (max - min);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const angle = preview ?? snapped;
  const ticks = hours ? 24 : 41;
  const lit = hours ? 0 : Math.floor((angle - start) / 4.5);
  const marks = useMemo(
    () =>
      Array.from({ length: ticks }, (_, i) => {
        const a = hours ? i * 15 : i * 4.5 - 90;
        const major = i % (hours ? 6 : 5) === 0;
        return (
          <path
            key={i}
            d={hours ? (major ? 'M66 10v11' : 'M66 10v5') : major ? 'M148 42v8' : 'M148 42v3'}
            stroke={hours ? '#153b34' : 'currentColor'}
            strokeWidth={major ? 2 : 1.3}
            opacity={hours ? (major ? 1 : 0.65) : i <= lit ? 0.94 : 0.33}
            strokeLinecap="round"
            transform={'rotate(' + a + ' ' + cx + ' ' + cy + ')'}
          />
        );
      }),
    [hours, cx, cy, lit, ticks],
  );

  function seek(e: PointerEvent<HTMLDivElement>, d: Drag, release: boolean) {
    const dx = (e.clientX - d.centerX) * d.scaleX;
    const dy = (e.clientY - d.centerY) * d.scaleY;
    if (Math.hypot(dx, dy) < radius * 0.32) return;
    const raw = hours ? dialAngle(dx, dy, d.reference) : dialAngle(dx, Math.min(dy, 0), 0);
    d.reference = raw;
    const bounded = Math.min(end, Math.max(start, raw));
    // Keep motion continuous between ticks while only passing valid discrete
    // values to the form. Releasing the pointer settles on the selected tick.
    if (!release) setPreview(bounded);
    const next = dialValue(bounded, start, end, min, max, step);
    if (next !== d.current) {
      d.current = next;
      onChange(next);
    }
  }

  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return;
    const node = e.currentTarget;
    const rect = node.getBoundingClientRect();
    const scaleX = width / rect.width,
      scaleY = height / rect.height;
    const centerX = rect.left + cx / scaleX,
      centerY = rect.top + cy / scaleY;
    const dx = (e.clientX - centerX) * scaleX,
      dy = (e.clientY - centerY) * scaleY;
    const reference =
      Math.hypot(dx, dy) < radius * 0.32 ? (start + end) / 2 : dialAngle(dx, dy, (start + end) / 2);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      centerX,
      centerY,
      scaleX,
      scaleY,
      reference,
      initial: value,
      current: value,
      moved: false,
    };
    node.setPointerCapture(e.pointerId);
  }
  function finish(e: PointerEvent<HTMLDivElement>, cancel: boolean) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (cancel) {
      if (d.current !== d.initial) onChange(d.initial);
    } else if (d.moved || Math.abs(d.reference - snapped) > 0.75) {
      seek(e, d, true);
    }
    setPreview(null);
  }
  return (
    <div
      className={'arc-dial ' + (hours ? 'fast-dial' : 'step-arc')}
      role="slider"
      tabIndex={0}
      data-no-swipe
      aria-label={hours ? 'Кольцо голодания' : 'Шкала шагов'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={selected}
      aria-valuetext={
        hours
          ? selected + ' ч голодания, ' + (24 - selected) + ' ч питания'
          : value.toLocaleString('ru-RU') + ' шагов при цели ' + max.toLocaleString('ru-RU')
      }
      data-dragging={preview !== null || undefined}
      onPointerDown={begin}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 2) return;
        d.moved = true;
        seek(e, d, false);
      }}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
      onLostPointerCapture={(e) => finish(e, true)}
      onKeyDown={(e) => {
        const next: Record<string, number> = {
          ArrowRight: selected + step,
          ArrowUp: selected + step,
          ArrowLeft: selected - step,
          ArrowDown: selected - step,
          PageUp: selected + step * (hours ? 2 : 10),
          PageDown: selected - step * (hours ? 2 : 10),
          Home: min,
          End: max,
        };
        if (!Object.hasOwn(next, e.key)) return;
        e.preventDefault();
        onChange(Math.min(max, Math.max(min, next[e.key])));
      }}
    >
      <svg viewBox={'0 0 ' + width + ' ' + height} fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0">
            <stop stopColor="var(--dial-start)" />
            <stop offset="1" stopColor="var(--dial-end)" />
          </linearGradient>
        </defs>
        {hours ? (
          <>
            <circle cx={cx} cy={cy} r={radius} stroke="#ffc37b" strokeWidth="10" />
            <circle
              className="arc-progress"
              cx={cx}
              cy={cy}
              r={radius}
              stroke={'url(#' + gradient + ')'}
              strokeWidth="10.5"
              pathLength="360"
              strokeDasharray="360"
              strokeDashoffset={360 - angle}
              transform="rotate(-90 66 66)"
            />
          </>
        ) : (
          <g strokeWidth="10" strokeLinecap="round">
            <path d="M33 144a115 115 0 0 1 230 0" stroke="currentColor" opacity=".14" />
            <path
              className="arc-progress"
              d="M33 144a115 115 0 0 1 230 0"
              pathLength="180"
              stroke={'url(#' + gradient + ')'}
              strokeDasharray="180"
              strokeDashoffset={90 - angle}
            />
          </g>
        )}
        {marks}
        <g
          className="arc-hand"
          style={{ transformOrigin: cx + 'px ' + cy + 'px', transform: 'rotate(' + angle + 'deg)' }}
        >
          {!hours && <path d="M148 42v16" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />}
          <g className="arc-grip" style={{ transformOrigin: cx + 'px ' + (cy - radius) + 'px' }}>
            <circle cx={cx} cy={cy - radius} r="15" className="arc-halo" fill="var(--dial-end)" />
            <circle cx={cx} cy={cy - radius} r="9" stroke="#103e35" strokeWidth="1.75" fill="#f3fff9" />
            <circle cx={cx} cy={cy - radius} r="4.25" fill="#189577" />
          </g>
        </g>
      </svg>
      {hours && (
        <b aria-hidden="true">
          {value}:{24 - value}
        </b>
      )}
    </div>
  );
}
