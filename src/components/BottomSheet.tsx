import { useEntryMorph } from '../hooks/useEntryMorph';
import { useTelegramBack } from '../lib/miniApp';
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
  useTransform,
} from 'motion/react';
import type { MealLog } from '../types';
import type { LiquidLens } from '../hooks/useTabSwipe';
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
    <form onSubmit={save} className="fit-form">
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
      <button className="fit-primary" disabled={nutrition.calories < 1}>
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
      [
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
          { opacity: 0, offset: 0.18 },
          { opacity: 1, offset: 0.61 },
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
        effect.currentTime = interrupted && typeof elapsed === 'number' ? Math.max(1, elapsed) : duration;
        effect.playbackRate = -1.45;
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

function MenuGrip({ timeline, onClose }: { timeline: RefObject<Animation[]>; onClose: () => void }) {
  const pull = useRef<{ id: number; y: number; time: number; height: number } | null>(null);
  function release(e: React.PointerEvent<HTMLDivElement>) {
    const start = pull.current;
    if (!start || start.id !== e.pointerId) return;
    pull.current = null;
    const distance = e.clientY - start.y;
    const fast = distance > 30 && distance / Math.max(1, e.timeStamp - start.time) > 0.65;
    if (e.type === 'pointerup' && (distance > Math.min(90, start.height * 0.25) || fast)) {
      onClose();
    } else {
      for (const effect of timeline.current) {
        if (effect.playState === 'paused') effect.play();
      }
    }
  }
  return (
    <div
      className="fit-grab"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        // Suppress WebKit's native drag/selection before it can steal pointerup.
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pull.current = {
          id: e.pointerId,
          y: e.clientY,
          time: e.timeStamp,
          height: e.currentTarget.parentElement!.offsetHeight,
        };
      }}
      onPointerMove={(e) => {
        const start = pull.current;
        if (!start || start.id !== e.pointerId) return;
        const distance = Math.max(0, e.clientY - start.y);
        // Scrub the actual opening timeline, so releasing cannot jump to a different shape.
        const progress = Math.max(0.1, 0.505 - 0.42 * Math.sqrt(distance / start.height));
        for (const effect of timeline.current) {
          effect.pause();
          effect.currentTime = morphDuration * progress;
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <i />
    </div>
  );
}

function StepsEntry({ steps, onSteps, onClose }: Pick<Props, 'steps' | 'onSteps' | 'onClose'>) {
  return (
    <form
      className="fit-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSteps(Number(new FormData(e.currentTarget).get('steps')));
        onClose();
      }}
    >
      <label>
        Шагов за день
        <input
          type="number"
          inputMode="numeric"
          name="steps"
          min={0}
          required
          placeholder="0"
          defaultValue={steps || ''}
        />
      </label>
      <button className="fit-primary">Сохранить</button>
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
  onSteps,
  selectedDate,
  onMeal,
  renderEditor,
}: Pick<Props, 'steps' | 'onSteps' | 'selectedDate' | 'onMeal' | 'renderEditor'> & {
  selection: Selection;
  closing: boolean;
  close: () => void;
  complete: () => void;
}) {
  const { panel, timeline } = useEntryMorph(selection.source, closing, complete, morphDuration);
  const action = selection.key;
  return (
    <div ref={panel} tabIndex={-1} className="fit-entry-card" data-action={action} inert={closing}>
      <MenuGrip timeline={timeline} onClose={close} />
      <div className="fit-entry-content">
        {action === 'manual' || action === 'steps' ? (
          <div className="fit-entry-form">
            <div className="fit-between">
              <h2>{action === 'manual' ? 'Добавить вручную' : 'Записать шаги'}</h2>
              <button type="button" className="fit-square" aria-label="Закрыть форму" onClick={close}>
                <X size={20} />
              </button>
            </div>
            {action === 'steps' ? (
              <StepsEntry steps={steps} onSteps={onSteps} onClose={close} />
            ) : (
              <ManualEntry selectedDate={selectedDate} onMeal={onMeal} onClose={close} />
            )}
          </div>
        ) : (
          renderEditor(action, close)
        )}
      </div>
    </div>
  );
}

function Sheet({ page, onClose, renderEditor, selectedDate, steps, onSteps, onMeal }: Props) {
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
  const { present, timeline } = useAddMorph(ref, menu, reduce);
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
      exit={{ opacity: menu ? 1 : 0 }}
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
          <MenuGrip timeline={timeline} onClose={onClose} />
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
            <StepsEntry steps={steps} onSteps={onSteps} onClose={onClose} />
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
  const reflection = useTransform(lens.x, (x) => (40 - parseFloat(x)) * 0.65 + '%');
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
                    {id !== 'add' && <span>{label}</span>}
                  </span>
                ))}
              </motion.span>
            </span>
            <motion.span className="fit-lens-reflection" style={{ x: reflection }} />
          </motion.span>
        </motion.span>
      </motion.span>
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
