import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, History, Moon, Play, Square, Sun, Timer, X } from 'lucide-react';
import type { UserProfile } from '../types';
import { useTelegramBack } from '../lib/miniApp';
import { clockTime, hour } from '../lib/fasting';
import { useFastingTimer } from '../hooks/useFastingTimer';
import { FastingPlan, planLabel } from './FastingPlan';
import { FastingHistoryModal } from './FastingHistoryModal';

interface FastingBannerProps {
  userEmail?: string;
  profile?: UserProfile;
  onSaveProfileField?: (key: keyof UserProfile, value: any) => void;
}

function Horizon({ night }: { night: boolean }) {
  return (
    <svg className="fast-horizon" viewBox="0 0 174 114" aria-hidden="true">
      <g className="fast-stars" fill="#dcfff0">
        <path d="M37 24l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM128 46l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
        <circle cx="65" cy="12" r="1.5" />
        <circle cx="49" cy="49" r="1.2" />
        <circle cx="109" cy="17" r="1.2" />
      </g>
      <g className="fast-orb">
        <circle cx="87" cy="40" r="30" fill="#eaffce" opacity=".055" />
        <circle cx="87" cy="40" r="23" fill="#f3ffb0" opacity=".10" />
        {night ? (
          <path d="M86 24a16 16 0 1 0 17 20A15 15 0 0 1 86 24" fill="#fff5c3" />
        ) : (
          <circle cx="87" cy="40" r="15" fill="#ffd38d" />
        )}
      </g>
      <path d="M0 94 49 61 62 68 87 51 98 57 115 45 148 63 174 55 V115 H0Z" fill="#528d80" />
      <path d="M0 96 53 73 77 80 114 60 128 65 155 43 174 56 V115 H0Z" fill="#285e55" />
      <path d="M0 97Q37 72 92 88T174 65V115H0Z" fill="#1c493f" />
      <path d="M0 107Q43 93 98 94T174 78V115H0Z" fill="#12382f" />
      <path
        d="M114 87l5-8h-3l4-7h-2l4-8 4 8h-2l4 7h-3l5 8zM137 91l7-12h-4l6-10h-3l6-13 6 13h-3l6 10h-4l7 12z"
        fill="#12382f"
      />
    </svg>
  );
}

export function FastingBanner({ userEmail, profile, onSaveProfileField }: FastingBannerProps) {
  const timer = useFastingTimer(userEmail, profile, onSaveProfileField);
  const {
    activeFast,
    fastingHours,
    currentPlan,
    fastingLogs,
    isGoalReached,
    isFasting,
    eatingWindowLeftMs,
    phaseEnd,
  } = timer;
  const [panel, setPanel] = useState<'plan' | 'history' | null>(null);
  const [fromPlan, setFromPlan] = useState(false);
  const [hours, setHours] = useState(fastingHours);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const open = !!panel;
  const close = () => setPanel(null);
  const back = () => (panel === 'history' && fromPlan ? setPanel('plan') : close());
  useTelegramBack(open, back);
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.documentElement.style.overflow = before;
    };
  }, [open]);
  useEffect(() => {
    if (panel) ref.current?.scrollTo(0, 0);
  }, [panel]);
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isFasting) await timer.endFasting();
      else await timer.startFasting(fastingHours, currentPlan);
    } finally {
      setBusy(false);
    }
  };
  const eating = !isFasting && eatingWindowLeftMs > 0;
  const active = isFasting || eating;
  const goal = activeFast?.target_hours || fastingHours;
  const shownPlan = isFasting ? planLabel(goal) : eating ? timer.windowPlan : currentPlan;
  const next = active && shownPlan !== currentPlan;
  const percent = Math.floor(timer.progressPercent);
  const caption = isFasting
    ? isGoalReached
      ? 'Цель достигнута'
      : 'Голодание'
    : eating
      ? 'Окно питания'
      : 'Голодание';
  const Icon = isGoalReached ? Check : eating ? Sun : Moon;
  return (
    <div className="fit-fasting">
      <section
        id="fasting-banner-card"
        className="fast-banner"
        aria-label="Интервальное голодание"
        data-phase={isGoalReached ? 'done' : isFasting ? 'fast' : eating ? 'meal' : 'idle'}
      >
        <Horizon night={!eating && !isGoalReached} />
        <div className="fast-top">
          <strong>
            <Icon size={16} />
            {caption}
          </strong>
          <button
            id="fasting-plan-selector-btn"
            title="Настроить часы и схему голодания"
            aria-expanded={panel === 'plan'}
            onClick={() => {
              setHours(fastingHours);
              setPanel('plan');
            }}
          >
            {shownPlan}
            <ChevronDown size={14} />
          </button>
          <button
            title="История голодания"
            onClick={() => {
              setFromPlan(false);
              setPanel('history');
            }}
          >
            <History size={18} />
          </button>
        </div>
        <div className="fast-time">
          <b role={active ? 'timer' : undefined}>
            {active
              ? isGoalReached
                ? timer.formattedElapsed
                : timer.formattedTimeLeft
              : fastingHours + ' ч'}
          </b>
          <span>
            {isGoalReached ? 'прошло с начала' : isFasting ? 'до цели' : eating ? 'до конца окна' : 'без еды'}
          </span>
        </div>
        {active && (
          <div
            className="fast-track"
            role="progressbar"
            aria-label={caption}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i id="fasting-progress-bar" style={{ width: timer.progressPercent + '%' }} />
          </div>
        )}
        <div className="fast-bottom">
          <div>
            {isFasting ? (
              <>
                <span>
                  Старт <b>{clockTime(phaseEnd - goal * hour)}</b> · Цель <b>{clockTime(phaseEnd)}</b>
                </span>
                <small>
                  {isGoalReached
                    ? 'Сверх цели +' + timer.formattedTimeLeft
                    : 'Прошло ' + timer.formattedElapsed + ' · ' + percent + '%'}
                </small>
              </>
            ) : eating ? (
              <>
                <span>
                  Окно до <b>{clockTime(phaseEnd)}</b>
                </span>
                <small>Прошло {timer.formattedElapsed}</small>
              </>
            ) : (
              <>
                <span>
                  <Sun size={14} /> Питание · {24 - fastingHours} ч
                </span>
                <small>Таймер не запущен</small>
              </>
            )}
            {next && <small>Далее · {currentPlan}</small>}
          </div>
          <button id={isFasting ? 'end-fasting-btn' : 'start-fasting-btn'} onClick={toggle} disabled={busy}>
            {isFasting ? <Square size={13} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            {isFasting ? 'Завершить' : 'Начать'}
          </button>
        </div>
      </section>
      {panel && (
        <dialog
          ref={ref}
          className="fast-dialog"
          data-no-swipe
          aria-label={panel === 'plan' ? 'Схема голодания' : 'История голодания'}
          onCancel={(e) => {
            e.preventDefault();
            back();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="fast-sheet">
            <header>
              {panel === 'history' && fromPlan ? (
                <button onClick={back} aria-label="Вернуться к схеме">
                  <ArrowLeft size={20} />
                </button>
              ) : panel === 'plan' ? (
                <Timer size={21} />
              ) : (
                <History size={21} />
              )}
              <h2>{panel === 'plan' ? 'Схема голодания' : 'История голодания'}</h2>
              <button onClick={close} aria-label="Закрыть">
                <X size={20} />
              </button>
            </header>
            {panel === 'plan' ? (
              <>
                <FastingPlan hours={hours} onChange={setHours} />
                {active && (
                  <p className="fast-hint">
                    Новая схема начнёт действовать при следующем запуске. Текущий таймер сохранится.
                  </p>
                )}
                <button
                  className="fast-apply"
                  onClick={() => {
                    if (hours !== fastingHours) timer.setPreferredPlan(planLabel(hours));
                    close();
                  }}
                >
                  <Check size={18} /> {hours === fastingHours ? 'Готово' : 'Сохранить ' + planLabel(hours)}
                </button>
                <button
                  className="fast-link"
                  onClick={() => {
                    setFromPlan(true);
                    setPanel('history');
                  }}
                >
                  <History size={17} /> История за 7 дней
                </button>
              </>
            ) : (
              <FastingHistoryModal
                fastingLogs={fastingLogs}
                active={isFasting}
                busy={busy}
                onToggle={toggle}
                onDeleteLog={timer.deleteFastingLog}
              />
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
