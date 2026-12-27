import { Droplet, Footprints, Plus, Pencil } from 'lucide-react';
import { motion } from 'motion/react';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
interface ActivityGridProps {
  stepsCount: number;
  stepsTarget: number;
  waterMl: number;
  waterTargetMl: number;
  onEditSteps: () => void;
  onAddWater: (ml: number) => void;
  onOpenWaterModal: () => void;
  isFutureDate: boolean;
}
export function ActivityGrid({
  stepsCount,
  stepsTarget,
  waterMl,
  waterTargetMl,
  onEditSteps,
  onOpenWaterModal,
  onAddWater,
  isFutureDate,
}: ActivityGridProps) {
  const steps = useAnimatedNumber(stepsCount),
    water = useAnimatedNumber(waterMl);
  return (
    <div className="fit-pair">
      {[
        {
          icon: Droplet,
          name: 'Вода',
          number: water + ' мл',
          pct: waterMl / waterTargetMl,
          open: onOpenWaterModal,
          edit: () => onAddWater(250),
          action: Plus,
          title: 'Добавить 250 мл',
        },
        {
          icon: Footprints,
          name: 'Шаги',
          number: steps.toLocaleString('ru-RU'),
          pct: stepsCount / stepsTarget,
          open: onEditSteps,
          edit: onEditSteps,
          action: Pencil,
          title: 'Записать шаги',
        },
      ].map((item) => (
        <div className="fit-stat" key={item.name}>
          <div className="fit-between">
            <button disabled={isFutureDate} onClick={item.open}>
              <small>
                <item.icon size={16} />
                <span>{item.name}</span>
              </small>
              <b>{item.number}</b>
            </button>
            <motion.button
              disabled={isFutureDate}
              whileTap={{ scale: 0.82 }}
              className="fit-square"
              title={item.title}
              onClick={item.edit}
            >
              <item.action size={20} />
            </motion.button>
          </div>
          <div className="fit-track">
            <i style={{ width: Math.min(100, item.pct * 100) + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
