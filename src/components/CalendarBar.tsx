import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { getTodayString, getLocalDateString } from '../lib/storage';

interface CalendarBarProps {
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  activeDatesWithData?: Set<string>;
}

function parseLocalDateStr(str: string): Date {
  const parts = str.split('-').map(Number);
  if (parts.length === 3) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

export const CalendarBar: React.FC<CalendarBarProps> = ({
  selectedDate,
  onSelectDate,
  activeDatesWithData = new Set(),
}) => {
  const todayStr = getTodayString();

  // Generate 7 days around selected date or current week
  const getWeekDays = () => {
    const current = parseLocalDateStr(selectedDate);
    const dayOfWeek = current.getDay(); // 0 is Sun, 1 is Mon
    const distanceToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const monday = new Date(current.getFullYear(), current.getMonth(), current.getDate() + distanceToMon);

    const days = [];
    const dayNamesRu = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const isoDate = getLocalDateString(d);
      const isFuture = isoDate > todayStr;
      days.push({
        dateStr: isoDate,
        dayNum: d.getDate(),
        dayName: dayNamesRu[i],
        isToday: isoDate === todayStr,
        isSelected: isoDate === selectedDate,
        isFuture,
        hasData: activeDatesWithData.has(isoDate),
      });
    }
    return days;
  };

  const days = getWeekDays();

  // Shift week back or forward
  const shiftWeek = (offsetDays: number) => {
    const current = parseLocalDateStr(selectedDate);
    current.setDate(current.getDate() + offsetDays);
    const targetStr = getLocalDateString(current);
    if (targetStr > todayStr) {
      // Don't shift past today
      onSelectDate(todayStr);
    } else {
      onSelectDate(targetStr);
    }
  };

  // Format header month year in Russian

  const [expanded, setExpanded] = useState(false);
  const reduce = useReducedMotion();
  const chosen = parseLocalDateStr(selectedDate);
  const yesterday = parseLocalDateStr(todayStr);
  yesterday.setDate(yesterday.getDate() - 1);
  const name =
    selectedDate === todayStr
      ? 'Сегодня'
      : selectedDate === getLocalDateString(yesterday)
        ? 'Вчера'
        : chosen.toLocaleDateString('ru-RU', { weekday: 'long' });
  return (
    <div className="fit-date">
      <div className="fit-between">
        <button className="fit-square" title="Предыдущий день" onClick={() => shiftWeek(-1)}>
          <ChevronLeft />
        </button>
        <button
          className="fit-selected"
          aria-expanded={expanded}
          title="Выбрать дату"
          onClick={() => setExpanded(!expanded)}
        >
          <motion.span
            key={selectedDate}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <strong>
              {name} <ChevronDown size={15} />
            </strong>
            <small>
              {chosen.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
            </small>
          </motion.span>
        </button>
        <button
          className="fit-square"
          title="Следующий день"
          disabled={selectedDate >= todayStr}
          onClick={() => shiftWeek(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.22 }}
          >
            <div className="fit-between">
              <button className="fit-square" title="Предыдущая неделя" onClick={() => shiftWeek(-7)}>
                <ChevronLeft />
              </button>
              <button
                onClick={() => {
                  onSelectDate(todayStr);
                  setExpanded(false);
                }}
              >
                Сегодня
              </button>
              <button
                className="fit-square"
                title="Следующая неделя"
                onClick={() => shiftWeek(7)}
                disabled={selectedDate >= todayStr}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="fit-days">
              {days.map((d) => (
                <button
                  key={d.dateStr}
                  aria-pressed={d.isSelected}
                  onClick={() => {
                    onSelectDate(d.dateStr);
                    setExpanded(false);
                  }}
                  disabled={d.isFuture}
                >
                  <small>{d.dayName}</small>
                  <b>{d.dayNum}</b>
                  {d.hasData && <i />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
