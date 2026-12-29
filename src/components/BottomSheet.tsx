import { GlassLens } from './GlassSwitch';
import { useGlassPull } from '../hooks/useGlassPull';
import { useEntryMorph } from '../hooks/useEntryMorph';
import { useTelegramBack, useTelegramSheetGestures } from '../lib/miniApp';
import { DiaryEditor } from './DiaryEditor';
import { Choice } from './Choice';
import { useCallback, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  Camera,
  Image,
  Mic,
  Star,
  Dumbbell,
  Scale,
  X,
  Plus,
  Lock,
  Sparkles,
  ChefHat,
  Footprints,
  Check,
  Minus,
  Utensils,
  Droplet,
  Pencil,
  BookOpen,
  ChartNoAxesColumn,
  ChevronLeft,
} from 'lucide-react';
import {
  type MotionValue,
  motion,
  AnimatePresence,
  useDragControls,
  usePresence,
  useReducedMotion,
} from 'motion/react';
import type { MealLog } from '../types';
import type { LiquidLens } from '../hooks/useLiquidLens';
import { MealEstimate } from './MealEstimate';

const actions = [
  ['camera', 'Камера', Camera],
  ['gallery', 'Галерея', Image],
  ['voice', 'Текст или голос', Mic],
  ['manual', 'Вручную', Pencil],
  ['favorites', 'Избранное', Star],
  ['recipe', 'Сгенерировать рецепт', Sparkles],
  ['fridge', 'Что в холодильнике?', ChefHat],
  ['workout', 'Записать тренировку', Dumbbell],
  ['weight', 'Записать вес', Scale],
  ['water', 'Вода', Droplet],
  ['steps', 'Шаги', Footprints],
] as const;
type Entry = (typeof actions)[number][0];
export type EntryEditor = Exclude<Entry, 'manual' | 'steps'>;
export type SheetPage = 'menu' | 'steps';
type Props = {
  page: SheetPage | null;
  onClose: () => void;
  renderEditor: (action: EntryEditor, close: () => void) => React.ReactNode;
  selectedDate: string;
  steps: number;
  stepTarget: number;
  onSteps: (value: number) => void;
  onMeal: (m: Omit<MealLog, 'id'>) => void;
};

function ManualEntry({ selectedDate, onMeal, onClose }: Pick<Props, 'selectedDate' | 'onMeal' | 'onClose'>) {
  const [nutrition, setNutrition] = useState({
    calories: 0,
    macros: { proteins_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
  });
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const title = String(values.get('title')).trim();
    if (!title || nutrition.calories < 1) return;
    onMeal({
      title,
      date: selectedDate,
      meal_type: values.get('type') as MealLog['meal_type'],
      calories: Math.round(nutrition.calories),
      ...nutrition.macros,
      logged_at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    });
    onClose();
  }
  return (
    <form onSubmit={save} className="entry-fields meal-fields">
      <label>
        Название блюда
        <input
          name="title"
          placeholder="Например, овсянка с ягодами"
          maxLength={120}
          required
          pattern=".*\S.*"
        />
      </label>
      <label>
        Приём пищи
        <Choice aria-label="Приём пищи" name="type">
          <option value="breakfast">Завтрак</option>
          <option value="lunch">Обед</option>
          <option value="dinner">Ужин</option>
          <option value="snack">Перекус</option>
        </Choice>
      </label>
      <MealEstimate
        {...nutrition}
        onChange={(calories, macros) => setNutrition({ calories, macros })}
        manual
      />
      <button className="editor-action" disabled={nutrition.calories < 1}>
        <Check size={18} />
        Сохранить в дневник
      </button>
    </form>
  );
}

// Animate the painted surface, not the dialog's layout or the drag transform.
// The same path runs backwards on dismiss, including a tap during the lift.
const morphDuration = 480;
function useAddMorph(ref: RefObject<HTMLDialogElement | null>, menu: boolean, reduce: boolean) {
  const [present, remove] = usePresence(menu);
  const timeline = useRef<Animation[]>([]);
  const returning = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!menu) {
      returning.current = true;
      return;
    }
    if (reduce || !dialog.animate) {
      if (!present) remove?.();
      return;
    }
    const sheet = dialog.querySelector<HTMLElement>('.fit-sheet')!;
    const toggle = dialog.querySelector<HTMLElement>('.fit-menu-toggle')!;
    const duration = morphDuration;
    const previous = timeline.current[0];
    const elapsed = previous?.currentTime;
    const pulled = !present && previous?.id === 'glass-pull' && elapsed != null;
    const drawn = getComputedStyle(sheet);
    const release = pulled && {
      translate: drawn.translate,
      scale: drawn.scale,
      borderRadius: drawn.borderRadius,
    };
    const interrupted = previous?.playState === 'running' || previous?.playState === 'paused';
    timeline.current.forEach((effect) => effect.cancel());
    // Layout offsets ignore the drag transform, which springs back during dismissal.
    const layer = dialog.getBoundingClientRect();
    const button = toggle.getBoundingClientRect();
    const dx = button.x + button.width / 2 - (layer.x + sheet.offsetLeft + sheet.offsetWidth / 2);
    const dy = button.y + button.height / 2 - (layer.y + sheet.offsetTop + sheet.offsetHeight / 2);
    const travel = (amount: number) => `${dx * amount}px ${dy * amount}px`;
    const options = { duration, fill: 'both' } as const;
    const surface = sheet.animate(
      release
        ? [
            {
              translate: travel(1),
              scale: `${button.width / sheet.offsetWidth} ${button.height / sheet.offsetHeight}`,
              borderRadius: '50%',
              easing: 'cubic-bezier(.69,0,.72,.92)',
            },
            release,
          ]
        : [
            {
              offset: 0,
              translate: travel(1),
              scale: `${button.width / sheet.offsetWidth} ${button.height / sheet.offsetHeight}`,
              borderRadius: '50%',
              easing: 'cubic-bezier(.36,0,.62,1)',
            },
            {
              offset: 0.18,
              translate: travel(0.82),
              scale: '0.32 0.23',
              borderRadius: '42%',
              easing: 'cubic-bezier(.17,.72,.28,1)',
            },
            {
              offset: 0.66,
              translate: travel(-0.02),
              scale: '1.012 1.017',
              borderRadius: '32px',
              easing: 'cubic-bezier(.22,.85,.4,1)',
            },
            { offset: 1, translate: '0px 0px', scale: '1 1', borderRadius: '34px' },
          ],
      options,
    );
    const contents = Array.from(sheet.children, (node) =>
      node.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: release ? 0.46 : 0.18 },
          { opacity: 1, offset: release ? 0.9 : 0.61 },
        ],
        options,
      ),
    );
    const turn = toggle
      .querySelector('svg')!
      .animate(
        [
          { transform: 'rotate(0deg)' },
          { transform: 'rotate(51deg)', offset: 0.57 },
          { transform: 'rotate(45deg)' },
        ],
        { ...options, easing: 'ease-out' },
      );
    const shade = dialog
      .querySelector('.fit-menu-shade')!
      .animate([{ opacity: 0 }, { opacity: 1, offset: 0.68 }], options);
    timeline.current = [surface, turn, shade, ...contents];
    for (const effect of timeline.current) {
      if (present && returning.current) effect.finish();
      else if (!present) {
        effect.currentTime =
          !release && interrupted && typeof elapsed === 'number' ? Math.max(1, elapsed) : duration;
        effect.playbackRate = release ? -1.14 : -1.45;
        effect.play();
      }
    }
    returning.current = false;
    if (!present) surface.onfinish = () => remove?.();
    return () => {
      surface.onfinish = null;
    };
  }, [menu, present, reduce, ref, remove]);
  useLayoutEffect(() => () => timeline.current.forEach((effect) => effect.cancel()), [menu]);
  return { present, timeline };
}

function StepsEntry({
  steps,
  stepTarget,
  onSteps,
  onClose,
}: Pick<Props, 'steps' | 'stepTarget' | 'onSteps' | 'onClose'>) {
  const [value, setValue] = useState(steps ? String(steps) : '');
  const count = Number(value);
  const target = stepTarget > 0 ? stepTarget : 10000;
  const fraction = Math.max(0, Math.min(1, count / target));
  const adjust = (delta: number) => setValue(String(Math.max(0, count + delta)));
  return (
    <form
      className="step-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSteps(count);
        onClose();
      }}
    >
      <div className="step-dial">
        <svg aria-hidden="true" viewBox="0 0 280 148" fill="none">
          <g strokeWidth="10" strokeLinecap="round">
            <path d="M25 129 a115 115 0 0 1 230 0" stroke="currentColor" opacity=".12" />
            <path
              d="M25 129 a115 115 0 0 1 230 0"
              pathLength="100"
              stroke="currentColor"
              strokeDasharray="100"
              strokeDashoffset={100 - fraction * 100}
            />
          </g>
          {Array.from({ length: 41 }, (_, i) => (
            <path
              key={i}
              d={i % 5 ? 'M140 26v4' : 'M140 26v9'}
              stroke="currentColor"
              opacity={i <= fraction * 40 ? 1 : 0.35}
              strokeWidth="1.5"
              transform={`rotate(${i * 4.5 - 90} 140 129)`}
            />
          ))}
        </svg>
        <label>
          Шагов за день
          <input
            type="number"
            inputMode="numeric"
            name="steps"
            min={0}
            required
            placeholder="0"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <p>
          Цель {target.toLocaleString('ru-RU')} <b>{Math.max(0, Math.floor((100 * count) / target))}%</b>
        </p>
      </div>
      <div className="step-actions">
        <button
          type="button"
          aria-label="Убрать 500 шагов"
          disabled={count <= 0}
          onClick={() => adjust(-500)}
        >
          <Minus size={15} />
          500
        </button>
        {[500, 1000].map((delta) => (
          <button
            type="button"
            key={delta}
            aria-label={`Добавить ${delta} шагов`}
            onClick={() => adjust(delta)}
          >
            <Plus size={15} />
            {delta.toLocaleString('ru-RU')}
          </button>
        ))}
      </div>
      <button className="editor-action" disabled={value === '' || count < 0}>
        <Check size={18} />
        Сохранить
      </button>
    </form>
  );
}

type Selection = { key: Entry; source: HTMLButtonElement };
function EntryCard({
  selection,
  closing,
  close,
  complete,
  steps,
  stepTarget,
  onSteps,
  selectedDate,
  onMeal,
  renderEditor,
}: Pick<Props, 'steps' | 'stepTarget' | 'onSteps' | 'selectedDate' | 'onMeal' | 'renderEditor'> & {
  selection: Selection;
  closing: boolean;
  close: () => void;
  complete: () => void;
}) {
  const { panel, timeline } = useEntryMorph(selection.source, closing, complete, morphDuration);
  const pull = useGlassPull(timeline, close);
  const action = selection.key;
  return (
    <div {...pull} ref={panel} tabIndex={-1} className="fit-entry-card" data-action={action} inert={closing}>
      <div className="fit-grab">
        <i />
      </div>
      <div className="fit-entry-content">
        {action === 'manual' || action === 'steps' ? (
          <DiaryEditor
            title={action === 'manual' ? 'Добавить вручную' : 'Записать шаги'}
            icon={action === 'manual' ? Utensils : Footprints}
            closeLabel="Закрыть форму"
            onClose={close}
            subtitle={new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru-RU', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          >
            {action === 'steps' ? (
              <StepsEntry steps={steps} stepTarget={stepTarget} onSteps={onSteps} onClose={close} />
            ) : (
              <ManualEntry selectedDate={selectedDate} onMeal={onMeal} onClose={close} />
            )}
          </DiaryEditor>
        ) : (
          renderEditor(action, close)
        )}
      </div>
    </div>
  );
}

function Sheet({ page, onClose, renderEditor, selectedDate, steps, stepTarget, onSteps, onMeal }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const controls = useDragControls();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const menu = page === 'menu';
  const [selection, select] = useState<Selection | null>(null);
  const [returning, setReturning] = useState(false);
  const restore = useRef<HTMLButtonElement | null>(null);
  const dismiss = selection ? () => setReturning(true) : onClose;
  useTelegramBack(!!selection, dismiss);
  const finishReturn = useCallback(() => {
    select(null);
    setReturning(false);
  }, []);
  useLayoutEffect(() => {
    if (!selection && restore.current) {
      restore.current.focus({ preventScroll: true });
      restore.current = null;
    }
  }, [selection]);
  useLayoutEffect(() => {
    const el = ref.current!;
    const saved = document.body.style.overflow;
    el.showModal();
    if (el.classList.contains('fit-menu-layer')) el.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      el.close();
      document.body.style.overflow = saved;
    };
  }, []);
  // Keep the native gesture disabled until the dialog has actually closed.
  useTelegramSheetGestures();
  const { present, timeline } = useAddMorph(ref, menu, reduce);
  const pull = useGlassPull(timeline, onClose);
  const heading = menu ? 'Добавить в дневник' : 'Записать шаги';
  return (
    <motion.dialog
      ref={ref}
      aria-labelledby={selection ? undefined : 'fit-sheet-name'}
      aria-label={selection ? selection.source.textContent || undefined : undefined}
      data-entry={selection ? (returning ? 'returning' : 'open') : undefined}
      className={menu ? 'fit-layer fit-menu-layer' : 'fit-layer'}
      data-closing={present ? undefined : 'true'}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      initial={menu || reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: menu && !selection ? 1 : 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
    >
      {menu && (
        <>
          <div className="fit-menu-shade" aria-hidden="true" />
          <button
            type="button"
            className="fit-menu-toggle"
            aria-label={selection ? 'К способам записи' : 'Закрыть карточку'}
            onClick={dismiss}
          >
            <Plus className="fit-toggle-plus" aria-hidden="true" size={32} strokeWidth={2.5} />
            <ChevronLeft className="fit-toggle-back" aria-hidden="true" size={30} strokeWidth={2.5} />
          </button>
        </>
      )}
      <motion.div
        className="fit-sheet"
        {...(menu && present && !selection ? pull : {})}
        inert={!!selection}
        drag={menu ? false : 'y'}
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          if (info.offset.y > 90 || info.velocity.y > 650) onClose();
        }}
        initial={reduce || menu ? false : { y: 110, scale: 0.92 }}
        animate={{ y: 0, scale: 1 }}
        exit={reduce || menu ? {} : { y: 75, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      >
        {menu ? (
          <div className="fit-grab">
            <i />
          </div>
        ) : (
          <div className="fit-grab" onPointerDown={(e) => controls.start(e)}>
            <i />
          </div>
        )}
        <div className="fit-between">
          <div className="grow">
            <h2 id="fit-sheet-name">{heading}</h2>
            <small>
              {new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru-RU', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </small>
          </div>
          {!menu && (
            <button aria-label="Закрыть карточку" className="fit-square" onClick={onClose}>
              <X size={20} />
            </button>
          )}
        </div>
        <motion.div
          key={page}
          className="fit-sheet-scroll"
          initial={menu || reduce ? false : { opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
        >
          {page === 'menu' ? (
            <div className="fit-choices">
              {actions.map(([key, label, Icon], index) => (
                <motion.button
                  key={key}
                  data-entry-key={key}
                  onClick={(event) => {
                    restore.current = event.currentTarget;
                    select({ key, source: event.currentTarget });
                  }}
                  initial={reduce ? false : { opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    delay: 0.1 + (4 - Math.ceil(Math.max(0, index - 2) / 2)) * 0.028,
                    duration: 0.24,
                  }}
                >
                  <span>
                    <Icon size={22} />
                  </span>
                  <b>{label}</b>
                </motion.button>
              ))}
            </div>
          ) : (
            <StepsEntry steps={steps} stepTarget={stepTarget} onSteps={onSteps} onClose={onClose} />
          )}
        </motion.div>
      </motion.div>
      {selection && (
        <EntryCard
          selection={selection}
          closing={returning}
          close={dismiss}
          complete={finishReturn}
          selectedDate={selectedDate}
          steps={steps}
          stepTarget={stepTarget}
          onSteps={onSteps}
          onMeal={onMeal}
          renderEditor={renderEditor}
        />
      )}
    </motion.dialog>
  );
}
export function BottomSheet(props: Props) {
  return <AnimatePresence>{props.page && <Sheet key="sheet" {...props} />}</AnimatePresence>;
}

export const diaryTabs = ['diary', 'schedule', 'stats', 'coach'] as const;
export type DiaryTab = (typeof diaryTabs)[number];
interface NavProps {
  dock: RefObject<HTMLElement | null>;
  lens: LiquidLens;
  highlight: MotionValue<string>;
  tab: DiaryTab;
  onTab: (s: DiaryTab) => void;
  onAdd: () => void;
  future: boolean;
}

export function DiaryNav({ tab, onTab, onAdd, future, highlight, dock, lens }: NavProps) {
  const reduce = useReducedMotion();
  const items = [
    { id: 'diary', label: 'Дневник', title: 'Дневник', Icon: BookOpen, action: () => onTab('diary') },
    {
      id: 'schedule',
      label: 'Спорт',
      title: 'График тренировок',
      Icon: Dumbbell,
      action: () => onTab('schedule'),
    },
    {
      id: 'add',
      label: future ? 'Будущий день заблокирован' : 'Добавить запись',
      Icon: future ? Lock : Plus,
      action: onAdd,
    },
    {
      id: 'stats',
      label: 'Прогресс',
      title: 'Графики прогресса',
      Icon: ChartNoAxesColumn,
      action: () => onTab('stats'),
    },
    { id: 'coach', label: 'Тренер', title: 'ИИ-Тренер', Icon: Sparkles, action: () => onTab('coach') },
  ] as const;
  return (
    <nav ref={dock} aria-label="Разделы FitAI" className="fit-nav">
      <motion.span aria-hidden="true" className="fit-nav-track" style={{ x: highlight }}>
        <span className="fit-nav-highlight">
          <span className="fit-nav-glass" />
        </span>
      </motion.span>
      <GlassLens lens={lens} items={items} />
      {items.map((item) =>
        item.id === 'add' ? (
          <motion.button
            key={item.id}
            whileTap={reduce ? undefined : { scale: 0.9, rotate: 15, y: 3 }}
            transition={{ type: 'spring', stiffness: 480, damping: 21 }}
            disabled={future}
            title={item.label}
            aria-label={item.label}
            aria-haspopup="dialog"
            className="fit-add"
            onClick={item.action}
          >
            <item.Icon aria-hidden="true" size={future ? 23 : 32} strokeWidth={2.5} />
          </motion.button>
        ) : (
          <button
            key={item.id}
            className="fit-nav-item"
            data-glass-item
            data-tab={item.id}
            aria-current={tab === item.id ? 'page' : undefined}
            aria-label={item.label}
            title={item.title}
            onClick={item.action}
          >
            <item.Icon aria-hidden="true" />
            <span aria-hidden="true">{item.label}</span>
          </button>
        ),
      )}
    </nav>
  );
}
