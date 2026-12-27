import React from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Lock } from 'lucide-react';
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
  const formatMonthYear = () => {
    const d = parseLocalDateStr(selectedDate);
    return d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  };

  const handleDateClick = (dateStr: string, isFuture: boolean) => {
    if (isFuture) {
      alert('🔒 Запись и выбор будущих дат заблокированы. Выберите сегодняшний или прошедший день.');
      return;
    }
    onSelectDate(dateStr);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-4 py-2.5 transition-colors">
      <div className="max-w-md mx-auto">
        {/* Month Navigation Row */}
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 capitalize">
            <CalendarIcon className="w-3.5 h-3.5 text-orange-500" />
            <span>{formatMonthYear()}</span>
            {selectedDate !== todayStr && (
              <button
                onClick={() => onSelectDate(todayStr)}
                className="ml-2 text-[10px] bg-orange-50 dark:bg-orange-950/80 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded-full font-medium border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/80"
              >
                Сегодня
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => shiftWeek(-7)}
              className="p-1 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Предыдущая неделя"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => shiftWeek(7)}
              className="p-1 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30"
              title="Следующая неделя"
              disabled={selectedDate >= todayStr}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Days Scroll Ribbon */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((item) => (
            <button
              key={item.dateStr}
              onClick={() => handleDateClick(item.dateStr, item.isFuture)}
              disabled={item.isFuture}
              title={item.isFuture ? 'Будущий день заблокирован' : item.dateStr}
              className={`flex flex-col items-center justify-center py-2.5 px-1 min-h-[52px] rounded-2xl transition-all relative touch-manipulation active:scale-95 ${
                item.isFuture
                  ? 'bg-slate-100/50 dark:bg-slate-800/30 text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-50 border border-dashed border-slate-200 dark:border-slate-800'
                  : item.isSelected
                    ? 'bg-gradient-to-b from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/25 scale-[1.03]'
                    : item.isToday
                      ? 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800/80'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`text-[10px] font-medium tracking-tight ${item.isSelected ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'}`}
              >
                {item.dayName}
              </span>

              <div className="flex items-center justify-center gap-0.5 mt-0.5">
                {item.isFuture ? (
                  <Lock className="w-3 h-3 text-slate-300" />
                ) : (
                  <span className="text-sm font-bold leading-none">{item.dayNum}</span>
                )}
              </div>

              {/* Indicator dot */}
              {item.hasData && !item.isFuture && (
                <span
                  className={`w-1 h-1 rounded-full mt-1 ${item.isSelected ? 'bg-white' : 'bg-orange-500'}`}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
