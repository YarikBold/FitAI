import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X, Dumbbell } from 'lucide-react';
import { useTelegramBack } from '../lib/miniApp';
import { useGlassPull } from '../hooks/useGlassPull';
import '../choice.css';

type Props = {
  children: ReactNode;
  value?: string | number;
  name?: string;
  id?: string;
  className?: string;
  'aria-label': string;
  disabled?: boolean;
  onChange?: (e: { target: { value: string } }) => void;
};
const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim();
export function Choice({
  children,
  value,
  name,
  id,
  className,
  'aria-label': label,
  disabled,
  onChange,
}: Props) {
  const options = Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{ value?: string | number; children: ReactNode; disabled?: boolean; title?: string }>(
        child,
      )
    )
      return [];
    const text = Children.toArray(child.props.children).join('').trim();
    return [
      {
        value: String(child.props.value ?? text),
        text,
        disabled: child.props.disabled,
        detail: child.props.title,
      },
    ];
  });
  const [local, set] = useState(options[0]?.value);
  const selected = String(value ?? local);
  const active = options.find((o) => o.value === selected);
  const [open, toggle] = useState(false);
  const [search, query] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const uid = useId();
  const list = options.filter(
    (o) =>
      !(o.disabled && !o.value) && normalize(o.text + ' ' + (o.detail || '')).includes(normalize(search)),
  );
  const close = () => toggle(false);
  useTelegramBack(open, close);
  useGlassPull(sheet, close, undefined, open);
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    dialog.showModal();
    const target =
      dialog.querySelector<HTMLButtonElement>('[aria-selected=true]') ||
      dialog.querySelector<HTMLButtonElement>('[role=option]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
    const top = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.documentElement.style.overflow = top;
    };
  }, [open]);
  function key(e: KeyboardEvent) {
    const items = Array.from(
      ref.current!.querySelectorAll<HTMLButtonElement>('[role=option]:not(:disabled)'),
    );
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[
        i === -1
          ? e.key === 'ArrowDown'
            ? 0
            : items.length - 1
          : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      ].focus();
    } else if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      items[0].click();
    }
  }
  return (
    <>
      {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
      <button
        type="button"
        className={'fit-choice ' + (className || '')}
        id={id}
        disabled={disabled}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? uid : undefined}
        onClick={() => {
          query('');
          toggle(true);
        }}
      >
        <span>{active?.text || label}</span>
        <ChevronDown size={17} />
      </button>
      {open &&
        createPortal(
          <dialog
            className="fit-picker"
            ref={ref}
            id={uid}
            aria-label={label}
            onKeyDown={key}
            onCancel={(e) => {
              e.preventDefault();
              close();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) close();
            }}
            data-no-swipe
          >
            <section ref={sheet}>
              <div className="fp-grab" />
              <header>
                <h2>{label}</h2>
                <button type="button" aria-label="Закрыть список" onClick={close}>
                  <X size={19} />
                </button>
              </header>
              {options.length > 6 && (
                <div className="fp-search">
                  <Search size={18} />
                  <input
                    aria-label="Поиск по списку"
                    placeholder="Поиск"
                    type="search"
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                </div>
              )}
              <div className="fp-options" role="listbox" aria-label={label}>
                {list.map((o) => (
                  <button
                    type="button"
                    key={o.value}
                    role="option"
                    aria-selected={selected === o.value}
                    disabled={o.disabled}
                    onClick={() => {
                      close();
                      if (selected === o.value) return;
                      set(o.value);
                      onChange?.({ target: { value: o.value } });
                      window.Telegram?.WebApp?.HapticFeedback?.selectionChanged();
                    }}
                  >
                    {o.detail && (
                      <i className="fp-mark">
                        <Dumbbell size={17} />
                      </i>
                    )}
                    <span>
                      {o.text}
                      {o.detail && <small aria-hidden="true">{o.detail}</small>}
                    </span>
                    {o.value === selected && <Check size={18} />}
                  </button>
                ))}
                {!list.length && <p role="status">Ничего не найдено</p>}
              </div>
            </section>
          </dialog>,
          document.querySelector('.fitai-frame') || document.body,
        )}
    </>
  );
}
