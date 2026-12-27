import { getLocalDateString, loadSteps, loadWaterIntake } from '../lib/storage';
import React, { useMemo } from 'react';
import { X, TrendingUp, Activity, Flame } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { WeightLog, MealLog } from '../types';
import { progressDays } from '../lib/progress';

interface ProgressChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  weights: WeightLog[];
  meals: MealLog[];
  email?: string;
  onDay: (date: string) => void;
}

export const ProgressChartModal: React.FC<ProgressChartModalProps> = ({
  isOpen,
  onClose,
  weights,
  meals,
  email,
  onDay,
}) => {
  const [metric, setMetric] = React.useState(0);
  const [index, setIndex] = React.useState(6);
  const chartData = useMemo(() => progressDays(weights, meals, new Date()), [weights, meals]);
  const measurements = chartData.filter((day) => day.weight !== undefined);
  const last = measurements.at(-1);
  const hasMeals = chartData.some((day) => day.calories !== undefined);

  if (!isOpen) return null;
  const today = new Date();
  const week = chartData.slice(-7).map((day, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i - 6);
    const key = getLocalDateString(date);
    const value =
      metric === 0 ? (day.calories ?? 0) : metric === 1 ? loadWaterIntake(key, email) : loadSteps(key, email);
    return { key, value, day: date.toLocaleDateString('ru-RU', { weekday: 'short' }), label: day.date };
  });
  const unit = ['ккал', 'мл', 'шагов'][metric],
    max = Math.max(1, ...week.map((d) => d.value));
  const point = week[index];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-500" />
              Прогресс
            </h2>
            <button
              aria-label="Закрыть статистику"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Charts Container */}
          <div className="p-4 overflow-y-auto space-y-6 flex-1">
            <section className="fit-week">
              <h3>Последние 7 дней</h3>
              <div>
                {['Калории', 'Вода', 'Шаги'].map((m, i) => (
                  <button key={m} aria-pressed={metric === i} onClick={() => setMetric(i)}>
                    {m}
                  </button>
                ))}
              </div>
              <strong aria-live="polite">
                {point.label} · {point.value.toLocaleString('ru-RU')} {unit}
              </strong>
              <div className="fit-bars">
                {week.map((d, i) => (
                  <button
                    key={d.key}
                    aria-label={d.label + ' · ' + d.value + ' ' + unit}
                    aria-pressed={i === index}
                    onClick={() => setIndex(i)}
                  >
                    <span>
                      <i style={{ height: (100 * d.value) / max + '%' }} />
                    </span>
                    {d.day}
                  </button>
                ))}
              </div>
              <button className="fit-insight" onClick={() => onDay(point.key)}>
                Открыть дневник за {point.label}
              </button>
            </section>
            <h3 className="font-bold">Статистика (30 дней)</h3>
            {/* Weight Chart */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                Динамика веса (кг)
              </h3>
              {last ? (
                <>
                  <p className="mb-3 text-xs text-slate-600 dark:text-slate-300">
                    Последний замер · {last.date} · <strong>{last.weight} кг</strong>
                  </p>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#cbd5e1"
                          opacity={0.2}
                        />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          tickMargin={8}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={['auto', 'auto']}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(val) => val.toFixed(1)}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            backgroundColor: 'var(--tw-colors-white)',
                          }}
                          labelStyle={{ color: '#64748b', fontWeight: 'bold', marginBottom: '4px' }}
                        />
                        <Line
                          type="linear"
                          connectNulls
                          isAnimationActive={false}
                          dataKey="weight"
                          name="Вес (кг)"
                          stroke="#10b981"
                          strokeWidth={3}
                          dot={{ r: 3, fill: '#10b981' }}
                          activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  За 30 дней нет замеров. Добавьте вес в дневник, чтобы увидеть динамику.
                </p>
              )}
            </div>

            {/* Calories Chart */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" />
                Калории (ккал)
              </h3>
              {hasMeals ? (
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" opacity={0.2} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickMargin={8}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                        contentStyle={{
                          borderRadius: '12px',
                          border: 'none',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        labelStyle={{ color: '#64748b', fontWeight: 'bold', marginBottom: '4px' }}
                      />
                      <Bar
                        dataKey="calories"
                        name="Калории"
                        fill="#f97316"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={40}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  За 30 дней нет записей о питании. График появится после первого приёма пищи.
                </p>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
