import React from 'react';
import { Camera, Image as ImageIcon, Mic, Star, Dumbbell, Scale, X, Plus, Lock, Sparkles, ChefHat } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (actionKey: string) => void;
  isFutureDate?: boolean;
  selectedDate?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  onSelectAction,
  isFutureDate = false,
  selectedDate
}) => {
  const actions = [
    {key:'manual', title:'Ввести еду вручную', subtitle:'Калории и БЖУ', icon:Plus, color:'bg-slate-900 text-white', badge:''},
    {
      key: 'camera',
      title: 'Камера',
      subtitle: 'ИИ-анализ по фото',
      icon: Camera,
      color: 'bg-orange-500 text-white shadow-orange-500/25',
      badge: 'ИИ'
    },
    {
      key: 'gallery',
      title: 'Галерея',
      subtitle: 'Загрузить из фото',
      icon: ImageIcon,
      color: 'bg-amber-500 text-white shadow-amber-500/25',
      badge: 'ИИ'
    },
    {
      key: 'recipe',
      title: 'Сгенерировать рецепт',
      subtitle: 'По ккал и цели',
      icon: Sparkles,
      color: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/25',
      badge: 'ИИ Chef'
    },
    {
      key: 'fridge',
      title: 'Что в холодильнике?',
      subtitle: 'ИИ-шеф по фото',
      icon: ChefHat,
      color: 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-orange-500/25',
      badge: 'ИИ Fridge'
    },
    {
      key: 'voice',
      title: 'Текст или голос',
      subtitle: '«Съел 200г творога...»',
      icon: Mic,
      color: 'bg-violet-600 text-white shadow-violet-600/25',
      badge: 'ИИ Voice'
    },
    {
      key: 'favorites',
      title: 'Избранное',
      subtitle: 'Любимые блюда',
      icon: Star,
      color: 'bg-yellow-500 text-white shadow-yellow-500/25',
      badge: 'Быстро'
    },
    {
      key: 'workout',
      title: 'Записать тренировку',
      subtitle: 'Калории и время',
      icon: Dumbbell,
      color: 'bg-emerald-500 text-white shadow-emerald-500/25',
      badge: 'Активность'
    },
    {
      key: 'weight',
      title: 'Записать вес',
      subtitle: 'Прогресс замера',
      icon: Scale,
      color: 'bg-sky-500 text-white shadow-sky-500/25',
      badge: 'Тело'
    }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm"
          />

          {/* Bottom Sheet Modal */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 max-w-md max-h-[92dvh] overflow-y-auto mx-auto bg-white rounded-t-[32px] p-5 shadow-2xl border-t border-slate-100"
          >
            {/* Grab Handle Header */}
            <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-4" />

            <div className="flex items-center justify-between mb-3 px-1">
              <div>
                <h2 className="text-base font-bold text-slate-900 tracking-tight">Добавить в дневник</h2>
                <p className="text-xs text-slate-500">
                  {isFutureDate ? 'Запись на будущее недоступна' : 'Выберите способ записи'}
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Future Date Lock Warning Banner */}
            {isFutureDate && (
              <div className="bg-red-50 border border-red-200 p-3 rounded-2xl mb-4 flex items-center gap-2.5 text-xs text-red-700 font-medium">
                <Lock className="w-4 h-4 text-red-500 shrink-0" />
                <span>
                  Запись приёмов пищи и тренировок на будущие дни ({selectedDate}) заблокирована! Выберите текущий или прошлый день.
                </span>
              </div>
            )}

            {/* 6 Actions Grid */}
            <div className="grid grid-cols-2 gap-2 mb-2 [&>button:first-child]:col-span-2">
              {actions.map((act) => {
                const IconComponent = act.icon;
                return (
                  <button
                    key={act.key}
                    disabled={isFutureDate}
                    onClick={() => {
                      if (isFutureDate) {
                        alert('🔒 Запись на будущие дни заблокирована!');
                        return;
                      }
                      onClose();
                      onSelectAction(act.key);
                    }}
                    className={`p-2 rounded-2xl border border-slate-100 transition-all text-left flex items-center gap-1.5 group ${
                      isFutureDate
                        ? 'opacity-40 bg-slate-100 cursor-not-allowed'
                        : 'bg-slate-50 hover:bg-slate-100 active:scale-[0.98]'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md ${act.color}`}>
                      <IconComponent className="w-5 h-5 stroke-[2]" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-xs font-bold text-slate-900 leading-tight">{act.title}</h3>
                        {act.badge && (
                          <span className="hidden text-[9px] font-bold text-slate-500 bg-white px-1.5 py-0.2 rounded-full border border-slate-200">
                            {act.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate">{act.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

interface CentralFABProps {
  onClick: () => void;
  isFutureDate?: boolean;
}

export const CentralFAB: React.FC<CentralFABProps> = ({ onClick, isFutureDate = false }) => {
  return (
    <div className="sticky bottom-0 z-30 flex justify-center border-t border-slate-200 bg-white px-4 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      <button
        onClick={onClick}
        className={`w-full max-w-md h-11 gap-2 font-bold text-sm rounded-2xl flex items-center justify-center shadow-sm transition-all duration-200 group ${
          isFutureDate
            ? 'bg-slate-400 text-white shadow-slate-400/30 cursor-not-allowed'
            : 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-500/25 active:scale-95'
        }`}
        title={isFutureDate ? 'Будущий день заблокирован' : 'Добавить запись'}
      >
        {isFutureDate ? (
          <><Lock className="w-5 h-5" />Будущий день заблокирован</>
        ) : (
          <><Plus className="w-5 h-5 stroke-[2.5]" />Добавить запись</>
        )}
      </button>
    </div>
  );
};
