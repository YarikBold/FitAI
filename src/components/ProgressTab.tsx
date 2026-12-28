import { getLocalDateString, loadSteps, loadWaterIntake } from '../lib/storage';
import React, { useMemo } from 'react';
import { TrendingUp, Activity, Flame } from 'lucide-react';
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

interface ProgressTabProps {
  active: boolean;
  preview?: boolean;
  weights: WeightLog[];
  meals: MealLog[];
  email?: string;
  onDay: (date: string) => void;
}

export const ProgressTab: React.FC<ProgressTabProps> = ({ active, preview, weights, meals, email, onDay }) => {
  const [metric, setMetric] = React.useState(0);
  const [index, setIndex] = React.useState(6);
  const today = new Date();
  const todayKey = getLocalDateString(today);
  const chartData = useMemo(() => progressDays(weights, meals, new Date()), [weights, meals, todayKey]);
  const measurements = chartData.filter((day) => day.weight !== undefined);
  const last = measurements.at(-1);
  const hasMeals = chartData.some((day) => day.calories !== undefined);

  if (!active && !preview) return null;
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
    <section className="fit-page fit-progress" inert={!active} aria-labelledby="progress-heading">
      <h2 className="fit-title" id="progress-heading">
        <TrendingUp size={23} />
        Прогресс
      </h2>
      <div className="fit-progress-grid">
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
        <section className="fit-month">
          <h3 className="font-bold">Статистика (30 дней)</h3>
          <div className="fit-chart">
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
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" opacity={0.2} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: 'var(--dim)' }}
                        tickMargin={8}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 10, fill: 'var(--dim)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => val.toFixed(1)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--surface)',
                          borderRadius: '12px',
                          border: 'none',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        labelStyle={{ color: 'var(--dim)', fontWeight: 'bold', marginBottom: '4px' }}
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
          <div className="fit-chart">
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
                      tick={{ fontSize: 10, fill: 'var(--dim)' }}
                      tickMargin={8}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 10, fill: 'var(--dim)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                      contentStyle={{
                        backgroundColor: 'var(--surface)',
                        borderRadius: '12px',
                        border: 'none',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                      labelStyle={{ color: 'var(--dim)', fontWeight: 'bold', marginBottom: '4px' }}
                    />
                    <Bar
                      isAnimationActive={false}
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
        </section>
      </div>
    </section>
  );
};
