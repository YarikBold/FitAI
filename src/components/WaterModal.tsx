import { DiaryEditor } from './DiaryEditor';
import React, { useState, useEffect, useId } from 'react';
import { Droplets, Plus, Minus, RotateCcw, Check } from 'lucide-react';

interface WaterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWaterMl: number;
  waterTargetMl: number;
  onUpdateWater: (newAmountMl: number) => void;
}

export const WaterModal: React.FC<WaterModalProps> = ({
  isOpen,
  onClose,
  currentWaterMl,
  waterTargetMl,
  onUpdateWater,
}) => {
  const id = useId();
  const [amount, setAmount] = useState<number>(currentWaterMl);

  useEffect(() => {
    setAmount(currentWaterMl);
  }, [currentWaterMl, isOpen]);

  if (!isOpen) return null;

  const handleQuickAdd = (delta: number) => {
    setAmount((prev) => Math.max(0, prev + delta));
  };

  const handleSave = () => {
    onUpdateWater(amount);
    onClose();
  };

  const handleReset = () => {
    setAmount(0);
  };

  const percent = waterTargetMl > 0 ? Math.min(100, Math.round((amount / waterTargetMl) * 100)) : 0;

  return (
    <DiaryEditor
      title="Учёт воды"
      subtitle="Выпито за день"
      icon={Droplets}
      closeLabel="Закрыть учёт воды"
      onClose={onClose}
    >
      <div className="meter-water">
        <div>
          <label className="meter-value">
            <input
              type="number"
              aria-label="Выпито за день, мл"
              inputMode="numeric"
              min="0"
              value={amount || ''}
              onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
              placeholder="0"
              style={{ width: Math.max(1, String(amount).length) + 'ch' }}
            />
            <span>мл</span>
          </label>
          <div className="meter-caption">
            Цель {waterTargetMl.toLocaleString('ru-RU')} мл <strong>{percent}%</strong>
          </div>
          <div className="meter-level">
            <span style={{ width: percent + '%' }} />
          </div>
        </div>
        <svg className="meter-glass" viewBox="0 0 96 106" aria-hidden="true">
          <defs>
            <linearGradient id={id + 'fill'} x2=".2" y2="1">
              <stop stopColor="#92ecea" />
              <stop offset="1" stopColor="#339bd3" />
            </linearGradient>
            <linearGradient id={id + 'wall'}>
              <stop stopColor="#d6ffff" stopOpacity=".4" />
              <stop offset=".18" stopColor="#cafaff" stopOpacity=".1" />
              <stop offset=".8" stopColor="#5296b7" stopOpacity=".17" />
              <stop offset="1" stopColor="#aff6fc" stopOpacity=".48" />
            </linearGradient>
            <clipPath id={id + 'clip'}>
              <path d="M12 12H84L75 90 Q74 100 48 100T21 90Z" />
            </clipPath>
          </defs>
          <ellipse cx="48" cy="97" rx="33" ry="6" fill="#084a6d" opacity=".15" />
          <path
            d="M10 12C10 0 86 0 86 12L77 91C76 105 20 105 19 91Z"
            fill={`url(#${id}wall)`}
            stroke="currentColor"
            strokeOpacity=".68"
            strokeWidth="1.5"
          />
          <g clipPath={`url(#${id}clip)`}>
            <g
              className="water-pour"
              style={{ transform: `translateY(${amount ? 92 - (77 * percent) / 100 : 114}px)` }}
            >
              <path d="M0 -3Q23 -11 48 -2T96 -3V108H0Z" fill="#65cde8" opacity=".52" />
              <path
                d="M0 0Q24 10 48 0T96 0V108H0Z"
                fill={`url(#${id}fill)`}
                stroke="#bffffc"
                strokeWidth="1.5"
              />
              <g fill="#eaffff" opacity=".8">
                <circle cx="37" cy="18" r="2" />
                <circle cx="57" cy="9" r="1.6" />
                <circle cx="42" cy="32" r="1.2" />
              </g>
            </g>
            <path d="M20 22L26 76" stroke="white" opacity=".44" strokeLinecap="round" strokeWidth="3" />
            <path
              d="M63 32h10m-9 12h6m-9 12h10m-9 12h6M59 80h9"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </g>
          <ellipse cx="48" cy="12" rx="37.5" ry="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>
      <div className="water-controls">
        {[-250, -100, 100, 250, 500].map((delta) => {
          const Sign = delta < 0 ? Minus : Plus;
          return (
            <button
              key={delta}
              type="button"
              data-add={delta > 0}
              aria-label={`${delta > 0 ? 'Добавить' : 'Убавить'} ${Math.abs(delta)} мл`}
              disabled={amount === 0 && delta < 0}
              onClick={() => handleQuickAdd(delta)}
            >
              <Sign size={15} />
              {Math.abs(delta)}
              {delta === 500 ? ' мл' : ''}
            </button>
          );
        })}
        <button type="button" onClick={handleReset} disabled={!amount}>
          <RotateCcw size={15} />
          Сбросить
        </button>
      </div>
      <button className="editor-action" type="button" onClick={handleSave}>
        <Check size={19} />
        Сохранить воду
      </button>
    </DiaryEditor>
  );
};
