import { useId, useMemo, useState } from 'react';
import { ArrowRight, ArrowDownRight, ArrowUpRight, MoveHorizontal } from 'lucide-react';
import type { WeightLog } from '../types';
import { dayLabel, deltaText, kg, weightDelta, weightPlot } from '../lib/weight';

export function WeightChart({ points, onDay }: { points: WeightLog[]; onDay?: (date: string) => void }) {
  const id = useId().replace(/:/g, '');
  const [picked, setPicked] = useState<string>();
  const { coords, path, min, max, average, ticks, span, start } = useMemo(() => weightPlot(points), [points]);
  const last = points.length - 1;
  const found = points.findIndex((p) => p.id === picked);
  const index = found < 0 ? last : found;
  const point = points[index];
  const { x, y } = coords[index];
  const change = weightDelta(points[last].weight_kg, points[0].weight_kg);
  const year = points[0].date.slice(0, 4) !== points[last].date.slice(0, 4);
  const at = (i: number) => setPicked(points[Math.max(0, Math.min(last, i))].id);
  function seek(clientX: number, el: HTMLElement) {
    const rect = el.getBoundingClientRect();
    const cursor = ((clientX - rect.left) * 300) / rect.width;
    const nearest = coords.reduce(
      (best, p, i) => (Math.abs(p.x - cursor) < Math.abs(coords[best].x - cursor) ? i : best),
      0,
    );
    at(nearest);
  }
  const dates = Array.from({ length: Math.min(4, span + 1) }, (_, i) => {
    const day = start + (span ? Math.round((i * span) / Math.min(3, span)) : 0);
    const date = new Date(day * 86400000);
    return date.toLocaleDateString('ru-RU', {
      timeZone: 'UTC',
      day: '2-digit',
      month: '2-digit',
      year: span >= 365 ? '2-digit' : undefined,
    });
  });
  return (
    <div className="mass-chart">
      <div className="mass-summary">
        <div>
          <span>
            {index === last ? 'Последний замер' : 'Замер'} · {dayLabel(point.date, year)}
          </span>
          <strong>
            {kg(point.weight_kg)} <small>кг</small>
          </strong>
        </div>
        {last > 0 && (
          <div className="mass-period">
            <b>
              {change < 0 ? <ArrowDownRight size={16} /> : change > 0 ? <ArrowUpRight size={16} /> : null}
              {deltaText(change)}
            </b>
            <span>за период</span>
          </div>
        )}
      </div>
      <div className="mass-plot">
        <div className="mass-scale" aria-hidden="true">
          {ticks.map((v) => (
            <span key={v}>{kg(Math.round(v * 10) / 10)}</span>
          ))}
        </div>
        <div
          className="mass-canvas"
          data-no-swipe
          role={last ? 'slider' : 'img'}
          aria-label="Динамика веса по дням"
          tabIndex={last ? 0 : undefined}
          aria-valuemin={last ? 1 : undefined}
          aria-valuemax={last ? last + 1 : undefined}
          aria-valuenow={last ? index + 1 : undefined}
          aria-valuetext={last ? dayLabel(point.date, true) + ' · ' + kg(point.weight_kg) + ' кг' : undefined}
          onKeyDown={(e) => {
            const move: Record<string, number> = {
              ArrowLeft: index - 1,
              ArrowRight: index + 1,
              ArrowUp: index + 1,
              ArrowDown: index - 1,
              Home: 0,
              End: last,
            };
            if (Object.hasOwn(move, e.key)) {
              e.preventDefault();
              at(move[e.key]);
            }
          }}
          onPointerDown={(e) => {
            if (!last || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            seek(e.clientX, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e.clientX, e.currentTarget);
          }}
        >
          <svg viewBox="0 0 300 132" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={'mass-fill' + id} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--trace)" stopOpacity=".30" />
                <stop offset="1" stopColor="var(--trace)" stopOpacity=".02" />
              </linearGradient>
              <linearGradient id={'mass-line' + id} gradientUnits="userSpaceOnUse" x1="8" x2="292">
                <stop stopColor="var(--trace-soft)" />
                <stop offset="1" stopColor="var(--trace)" />
              </linearGradient>
            </defs>
            {[16, 66, 116].map((y) => (
              <path key={y} d={'M0 ' + y + 'h300'} stroke="var(--hair)" strokeDasharray="4 5" />
            ))}
            {!!last && (
              <>
                <path className="mass-fill" d={path + ' L292 132 H8Z'} fill={'url(#mass-fill' + id + ')'} />
                <path
                  className="mass-line"
                  d={path}
                  pathLength="1"
                  fill="none"
                  stroke={'url(#mass-line' + id + ')'}
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
                {points.length <= 28 &&
                  coords.map((p, i) => (
                    <circle
                      className="mass-dot"
                      key={points[i].id}
                      cx={p.x}
                      cy={p.y}
                      r="3"
                      fill="var(--surface)"
                      stroke="var(--trace)"
                      strokeWidth="2"
                    />
                  ))}
              </>
            )}
            <path d={'M' + x + ' ' + y + ' V132'} stroke="var(--trace)" strokeDasharray="3 4" />
          </svg>
          <i className="mass-spot" style={{ left: x / 3 + '%', top: (y / 132) * 100 + '%' }} />
        </div>
        <div className="mass-dates">
          {dates.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
      </div>
      {last > 0 ? (
        <>
          <dl className="mass-stats">
            {(
              [
                ['Минимум', min],
                ['В среднем', average],
                ['Максимум', max],
              ] as const
            ).map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{kg(Math.round(v * 10) / 10)} кг</dd>
              </div>
            ))}
          </dl>
          <p className="mass-foot">
            <MoveHorizontal size={15} /> По последнему замеру каждого дня
          </p>
        </>
      ) : (
        <p className="mass-foot">Линия появится после замера в другой день</p>
      )}
      {onDay && (
        <button type="button" className="mass-day" onClick={() => onDay(point.date)}>
          Открыть дневник за {dayLabel(point.date, year)} <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
