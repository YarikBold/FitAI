import { useEffect, useState, useImperativeHandle, useRef, type Ref } from 'react';
import {
  BellRing,
  CalendarClock,
  Clock3,
  Droplets,
  Footprints,
  Dumbbell,
  Timer,
  Utensils,
  ChartColumn,
  RefreshCw,
} from 'lucide-react';
import { currentPlan, enableTelegram, savePlan, telegramEnabled } from '../lib/telegram';
import { reminderSlots, slotKeys, defaultPlan, readPlan, deviceZone, type Slot } from '../lib/reminderPlan';
const icons = {
  breakfast: Utensils,
  food: Utensils,
  food2: Utensils,
  water: Droplets,
  water2: Droplets,
  steps: Footprints,
  workout: Dumbbell,
  stats: ChartColumn,
  reactivation: RefreshCw,
};

export type ScheduleHandle = { save: () => Promise<boolean> };
export function ReminderSettings({ cloud, ref }: { cloud: boolean; ref: Ref<ScheduleHandle> }) {
  const footer = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(telegramEnabled);
  const [plan, setPlan] = useState(() => currentPlan() || defaultPlan());
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    function sync() {
      setActive(telegramEnabled());
      if (!dirty) setPlan(currentPlan() || defaultPlan());
    }
    window.addEventListener('fitai-telegram-consent', sync);
    sync();
    return () => window.removeEventListener('fitai-telegram-consent', sync);
  }, [dirty]);
  useEffect(() => {
    window.dispatchEvent(new Event('fitai-refresh-reminders'));
  }, []);
  const zone = deviceZone();
  const valid = !!readPlan(plan);
  const update = (patch: Partial<typeof plan>) => {
    setPlan({ ...plan, ...patch });
    setDirty(true);
    setNotice('');
  };
  const setTime = (key: Slot, time: string | null) => update({ times: { ...plan.times, [key]: time } });
  async function commit(action: 'off' | 'enable' | 'save') {
    setBusy(true);
    setNotice('');
    try {
      const result =
        action === 'enable'
          ? await enableTelegram(cloud ? plan : undefined)
          : await savePlan(action === 'off' ? null : plan);
      if (result === 'conflict')
        return setNotice(
          'Уже есть привязка к другому аккаунту. Отправьте /stop в прежнем чате и подключите заново.',
        );
      if (!result)
        return setNotice(
          'Изменения не подтверждены. Откройте мини-приложение заново и проверьте настройки. Для отключения можно отправить боту /stop.',
        );
      setDirty(false);
      setNotice(
        action === 'off'
          ? 'Напоминания отключены.'
          : action === 'enable'
            ? 'Тестовое сообщение отправлено.'
            : 'Расписание сохранено.',
      );
      return true;
    } finally {
      setBusy(false);
    }
  }
  useImperativeHandle(ref, () => ({
    save: async () => {
      if (busy) return false;
      if (!dirty) return true;
      if (!active) setNotice('Чтобы получать напоминания, нажмите «Включить и проверить».');
      else if (valid && (await commit('save'))) return true;
      footer.current?.scrollIntoView({ block: 'center' });
      return false;
    },
  }));
  return (
    <div className="fit-reminders">
      <p>
        {cloud
          ? active
            ? 'Бот напишет, даже когда FitAI закрыт. Чтобы отключить всё, отправьте боту /stop.'
            : 'При включении бот отправит одно пробное сообщение. Расписание будет работать и при закрытом FitAI.'
          : 'Напоминания доступны, пока FitAI открыт.'}
      </p>
      {cloud && (
        <>
          <button
            type="button"
            className="fit-reminder-toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <CalendarClock size={20} />
            <span>
              Расписание
              <small>
                {plan.zone.replaceAll('_', ' ')} · {Object.values(plan.times).filter(Boolean).length} из{' '}
                {slotKeys.length} выбрано
              </small>
            </span>
            <span>{expanded ? 'Свернуть' : 'Изменить'}</span>
          </button>
          {expanded && (
            <fieldset disabled={busy}>
              {zone !== plan.zone && (
                <button type="button" className="fit-quiet" onClick={() => update({ zone })}>
                  Сменить часовой пояс на {zone}
                </button>
              )}
              {slotKeys.map((key) => {
                const [label, time] = reminderSlots[key];
                const Icon = icons[key];
                const value = plan.times[key];
                return (
                  <div key={key} className="fit-reminder-row">
                    <Icon size={17} aria-hidden />
                    <label htmlFor={'toggle-' + key}>{label}</label>
                    {value !== null && (
                      <input
                        type="time"
                        aria-label={'Время · ' + label}
                        value={value}
                        onChange={(e) => setTime(key, e.target.value)}
                      />
                    )}
                    <input
                      id={'toggle-' + key}
                      type="checkbox"
                      role="switch"
                      checked={value !== null}
                      onChange={(e) => setTime(key, e.target.checked ? time : null)}
                    />
                  </div>
                );
              })}
              <p>
                Пропустим уже записанные приёмы пищи и шаги. Для воды пороги — 750 мл днём и 1 500 мл вечером.
              </p>
              <div className="fit-reminder-row">
                <Clock3 size={17} />
                <label htmlFor="fast-alerts">Начало и конец голодания</label>
                <input
                  id="fast-alerts"
                  type="checkbox"
                  role="switch"
                  checked={plan.fast}
                  onChange={(e) => update({ fast: e.target.checked })}
                />
              </div>
              <div className="fit-reminder-row">
                <Timer size={17} />
                <label htmlFor="rest-alerts">Отдых между подходами</label>
                <input
                  id="rest-alerts"
                  type="checkbox"
                  role="switch"
                  checked={plan.rest}
                  onChange={(e) => update({ rest: e.target.checked })}
                />
              </div>
              <p>Время этих оповещений задают таймеры. Доставка после завершения может занять до минуты.</p>
            </fieldset>
          )}
          {!valid && (
            <p role="alert">
              Укажите время. Два напоминания о воде или два приёма пищи должны быть в разное время.
            </p>
          )}
          {active && dirty && (
            <button
              className="fit-primary w-full"
              type="button"
              disabled={busy || !valid}
              onClick={() => commit('save')}
            >
              Сохранить расписание
            </button>
          )}
        </>
      )}
      <button
        type="button"
        className="fit-quiet w-full"
        ref={footer}
        disabled={busy || (!active && !valid)}
        onClick={() => commit(active ? 'off' : 'enable')}
      >
        <BellRing size={16} />
        {busy ? 'Подождите…' : active ? 'Отключить' : 'Включить и проверить'}
      </button>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
