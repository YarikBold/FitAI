import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Timer,
  Play,
  Square,
  Utensils,
  Zap,
  Sparkles,
  ChevronDown,
  Check,
  History,
  Sliders,
  Plus,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { FASTING_PLANS, useFastingTimer, parsePlanHours } from '../hooks/useFastingTimer';
import { UserProfile } from '../types';
import { FastingHistoryModal } from './FastingHistoryModal';

interface FastingBannerProps {
  userEmail?: string;
  profile?: UserProfile;
  onSaveProfileField?: (key: keyof UserProfile, value: any) => void;
}

export const FastingBanner: React.FC<FastingBannerProps> = ({ userEmail, profile, onSaveProfileField }) => {
  const {
    isFasting,
    activeFast,
    fastingLogs,
    currentPlan,
    fastingHours,
    eatingHours,
    progressPercent,
    isGoalReached,
    statusText,
    formattedTimeLeft,
    formattedElapsed,
    startFasting,
    endFasting,
    deleteFastingLog,
    setPreferredPlan,
    refreshFromStorageAndDb,
  } = useFastingTimer(userEmail, profile, onSaveProfileField);

  const [showPlanMenu, setShowPlanMenu] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [customHours, setCustomHours] = useState<number>(fastingHours || 16);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCustomHours(fastingHours || 16);
  }, [fastingHours]);

  const updateMenuPosition = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setMenuPosition({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 240)),
      });
    }
  };

  const handleToggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!showPlanMenu) {
      updateMenuPosition();
    }
    setShowPlanMenu((prev) => !prev);
  };

  // Close on outside click or window resize/scroll
  useEffect(() => {
    if (!showPlanMenu) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setShowPlanMenu(false);
      }
    };

    const handleScrollOrResize = () => {
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [showPlanMenu]);

  const handleToggleFasting = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (isFasting) {
        await endFasting();
      } else {
        await startFasting(fastingHours, currentPlan);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectPlan = (planId: string) => {
    const hours = parsePlanHours(planId).fastingHours;
    setCustomHours(hours);
    setPreferredPlan(planId);
    setShowPlanMenu(false);
    setIsCustomMode(false);
  };

  const handleApplyCustomHours = (hours: number) => {
    const eating = Math.max(0, 24 - hours);
    const planStr = `${hours}:${eating}`;
    setCustomHours(hours);
    setPreferredPlan(planStr);
    setShowPlanMenu(false);
    setIsCustomMode(false);
  };

  return (
    <>
      <div className="max-w-md mx-auto px-2 pt-1 pb-1">
        <div
          id="fasting-banner-card"
          className="relative rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 text-slate-100 p-3.5 border border-slate-800/90 shadow-md backdrop-blur-md transition-all duration-300"
        >
          {/* Top & Background subtle ambient glow */}
          <div
            className={`absolute -right-8 -top-8 w-24 h-24 rounded-full blur-2xl pointer-events-none transition-opacity duration-700 overflow-hidden ${
              isFasting ? 'bg-indigo-500/20' : 'bg-emerald-500/15'
            }`}
          />

          {/* Main Flex Row */}
          <div className="flex items-center justify-between gap-3 relative z-10">
            {/* Left Block: Icon + Status + Time */}
            <div className="flex items-center gap-3 min-w-0">
              {/* Status Icon Indicator */}
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border transition-all duration-300 ${
                  isFasting
                    ? 'bg-indigo-950/90 border-indigo-500/50 text-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                    : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                }`}
              >
                {isFasting ? <Timer className="w-4 h-4" /> : <Utensils className="w-4 h-4" />}
              </div>

              {/* Status Details */}
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5 shrink-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 inline-block ${
                        isFasting
                          ? 'bg-indigo-400 shadow-[0_0_6px_rgba(129,140,248,0.8)]'
                          : 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                      }`}
                    />
                    <span>{statusText}</span>
                  </span>

                  {/* Plan Badge / Selector button */}
                  <div className="relative">
                    <button
                      ref={triggerRef}
                      type="button"
                      id="fasting-plan-selector-btn"
                      onClick={handleToggleMenu}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-750 active:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer shadow-sm"
                      title="Настроить часы и схему голодания"
                    >
                      <span>{currentPlan}</span>
                      <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                    </button>

                    {/* Plan Selection Dropdown rendered via Portal directly to body */}
                    {showPlanMenu &&
                      typeof document !== 'undefined' &&
                      createPortal(
                        <div
                          ref={menuRef}
                          style={{
                            position: 'fixed',
                            top: `${menuPosition.top}px`,
                            left: `${menuPosition.left}px`,
                            zIndex: 9999,
                          }}
                          className="w-60 bg-slate-900/98 dark:bg-slate-950/98 border border-slate-700/90 rounded-2xl shadow-2xl p-2 text-left backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 border-b border-slate-800 flex items-center justify-between">
                            <span>Схема и цель</span>
                            <span className="text-[9px] text-indigo-400 font-semibold lowercase">
                              цель: {fastingHours}ч
                            </span>
                          </div>

                          {/* Standard Presets */}
                          <div className="space-y-0.5 mt-1.5">
                            {FASTING_PLANS.map((plan) => (
                              <button
                                key={plan.id}
                                type="button"
                                onClick={() => handleSelectPlan(plan.id)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between transition-all ${
                                  currentPlan === plan.id
                                    ? 'bg-indigo-600/30 text-indigo-200 font-bold border border-indigo-500/30'
                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                                }`}
                              >
                                <div className="truncate pr-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-extrabold text-white">{plan.id}</span>
                                    <span className="text-[10px] text-slate-400 font-normal">
                                      ({plan.fastingHours}ч / {plan.eatingHours}ч)
                                    </span>
                                  </div>
                                </div>
                                {currentPlan === plan.id && (
                                  <Check className="w-4 h-4 text-indigo-400 shrink-0 ml-1" />
                                )}
                              </button>
                            ))}
                          </div>

                          {/* Custom Target Hours Adjustment Section */}
                          <div className="mt-2 pt-2 border-t border-slate-800/90 px-1">
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-1.5">
                              <span className="flex items-center gap-1">
                                <Sliders className="w-3 h-3 text-indigo-400" />
                                Своя цель (часы)
                              </span>
                              <span className="text-xs font-mono font-black text-indigo-300">
                                {customHours}ч
                              </span>
                            </div>

                            <div className="flex items-center gap-2 mb-2">
                              <button
                                type="button"
                                onClick={() => setCustomHours((h) => Math.max(8, h - 1))}
                                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center font-bold text-xs transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>

                              <input
                                type="range"
                                min={8}
                                max={24}
                                step={1}
                                value={customHours}
                                onChange={(e) => setCustomHours(parseInt(e.target.value, 10))}
                                className="flex-1 accent-indigo-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                              />

                              <button
                                type="button"
                                onClick={() => setCustomHours((h) => Math.min(24, h + 1))}
                                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center font-bold text-xs transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleApplyCustomHours(customHours)}
                              className="w-full py-1.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 text-white font-bold text-xs transition-colors shadow-sm"
                            >
                              Установить {customHours}ч ({customHours}:{Math.max(0, 24 - customHours)})
                            </button>
                          </div>

                          {/* History shortcut in dropdown menu */}
                          <div className="mt-2 pt-2 border-t border-slate-800/90">
                            <button
                              type="button"
                              onClick={() => {
                                setShowPlanMenu(false);
                                setShowHistoryModal(true);
                              }}
                              className="w-full py-1.5 px-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <History className="w-3.5 h-3.5 text-indigo-400" />
                              <span>История за 7 дней</span>
                            </button>
                          </div>
                        </div>,
                        document.body,
                      )}
                  </div>
                </div>

                {/* Time display */}
                <div className="mt-0.5">
                  {isFasting ? (
                    <div className="text-xs text-slate-300 flex items-center gap-1">
                      <span className="text-slate-400 font-medium text-[11px]">
                        {isGoalReached ? 'Сверх цели:' : 'Осталось:'}
                      </span>
                      <span className="font-extrabold font-mono text-sm tracking-tight text-white">
                        {formattedTimeLeft}
                      </span>
                      {isGoalReached && (
                        <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/80 border border-emerald-700/60 px-1.5 py-0.5 rounded-full ml-1">
                          Цель выполнена!
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-300 flex items-center gap-1">
                      <span className="text-slate-400 font-medium text-[11px]">
                        {statusText === 'Окно питания' && formattedTimeLeft !== '00:00:00'
                          ? 'Окно закроется:'
                          : 'Статус:'}
                      </span>
                      <span className="font-extrabold font-mono text-sm tracking-tight text-white">
                        {statusText === 'Окно питания' && formattedTimeLeft !== '00:00:00'
                          ? formattedTimeLeft
                          : 'Готов к старту'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Block: Action Toggle Button (Start / End) */}
            <div className="shrink-0">
              {isFasting ? (
                <button
                  type="button"
                  id="end-fasting-btn"
                  onClick={handleToggleFasting}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 hover:border-rose-400 active:scale-95 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-rose-400/30 text-rose-400" />
                  <span>Завершить</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="start-fasting-btn"
                  onClick={handleToggleFasting}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold border border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/20 hover:border-indigo-400 active:scale-95 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-indigo-400/40 text-indigo-300" />
                  <span>Начать</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Progress Bar */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800 rounded-b-2xl overflow-hidden pointer-events-none">
            <div
              id="fasting-progress-bar"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
              className={`h-full transition-all duration-1000 ease-linear ${
                isFasting
                  ? 'bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]'
                  : 'bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Fasting History & Analytics Modal */}
      <FastingHistoryModal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        fastingLogs={fastingLogs}
        activeFast={activeFast}
        onDeleteLog={deleteFastingLog}
        onStartFasting={() => startFasting(fastingHours, currentPlan)}
        onEndFasting={endFasting}
        currentPlan={currentPlan}
      />
    </>
  );
};
