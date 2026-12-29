import { Minus, Moon, Plus, Sun } from 'lucide-react';
import { FASTING_PLANS } from '../hooks/useFastingTimer';

export const planLabel = (hours: number) => hours + ':' + (24 - hours);

export function FastingPlan({ hours, onChange }: { hours: number; onChange: (hours: number) => void }) {
  return (
    <div className="fast-plan">
      <div className="fast-face">
        <div className="fast-dial" aria-hidden="true">
          <svg viewBox="0 0 112 112">
            <circle cx="56" cy="56" r="47" fill="none" stroke="#ffc37b" strokeWidth="9" />
            <circle
              cx="56"
              cy="56"
              r="47"
              fill="none"
              stroke="#75e4c3"
              strokeWidth="10"
              pathLength="24"
              strokeDasharray={hours + ' 24'}
              transform="rotate(-90 56 56)"
            />
            {Array.from({ length: 24 }, (_, i) => (
              <path
                key={i}
                d={i % 6 ? 'M56 3V7' : 'M56 3V13'}
                transform={'rotate(' + i * 15 + ' 56 56)'}
                stroke="#123b36"
                strokeWidth={i % 6 ? 1 : 2}
              />
            ))}
          </svg>
          <b>{planLabel(hours)}</b>
        </div>
        <div className="fast-legend">
          <div>
            <Moon size={18} />
            <span>Голодание</span>
            <strong>{hours} ч</strong>
          </div>
          <div>
            <Sun size={18} />
            <span>Питание</span>
            <strong>{24 - hours} ч</strong>
          </div>
        </div>
      </div>
      <div className="fast-presets" role="group" aria-label="Готовые схемы">
        {FASTING_PLANS.slice()
          .sort((a, b) => a.fastingHours - b.fastingHours)
          .map((plan) => (
            <button
              key={plan.id}
              type="button"
              aria-pressed={hours === plan.fastingHours}
              onClick={() => onChange(plan.fastingHours)}
            >
              {plan.id}
              <span aria-hidden="true">
                <i style={{ width: (plan.fastingHours / 24) * 100 + '%' }} />
              </span>
            </button>
          ))}
      </div>
      <div className="fast-hours">
        <strong>Своя длительность</strong>
        <span>{hours} ч</span>
      </div>
      <div className="fast-range">
        <button
          type="button"
          aria-label="Уменьшить на 1 час"
          disabled={hours <= 8}
          onClick={() => onChange(hours - 1)}
        >
          <Minus size={18} />
        </button>
        <input
          type="range"
          min={8}
          max={24}
          step={1}
          value={hours}
          onChange={(e) => onChange(e.target.valueAsNumber)}
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--pine) ' + ((hours - 8) / 16) * 100 + '%, var(--hair) 0)',
          }}
          aria-label="Часы голодания"
          aria-valuetext={hours + ' ч голодания, ' + (24 - hours) + ' ч питания'}
        />
        <button
          type="button"
          aria-label="Увеличить на 1 час"
          disabled={hours >= 24}
          onClick={() => onChange(hours + 1)}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}
