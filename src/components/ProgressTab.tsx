import { getLocalDateString, loadSteps, loadWaterIntake } from '../lib/storage';
import React, { useMemo } from 'react';
import { TrendingUp, Activity, Flame, Droplets, Footprints, ArrowRight } from 'lucide-react';
import {
  AreaChart,
  Area,
  ReferenceLine,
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
  targets: [number, number, number];
  preview?: boolean;
  weights: WeightLog[];
  meals: MealLog[];
  email?: string;
  onDay: (date: string) => void;
}

export const ProgressTab: React.FC<ProgressTabProps> = ({
  active,
  targets,
  preview,
  weights,
  meals,
  email,
  onDay,
}) => {
  const [metric, setMetric] = React.useState(0);
  const [index, setIndex] = React.useState(6);
  const today = new Date();
  const todayKey = getLocalDateString(today);
  const chartData = useMemo(() => progressDays(weights, meals, new Date()), [weights, meals, todayKey]);
  const measurements = chartData.filter((day) => day.weight !== undefined);
  const last = measurements.at(-1);
  const logged = chartData.filter((day) => day.calories !== undefined);
  const average = Math.round(logged.reduce((sum, d) => sum + d.calories, 0) / logged.length);
  const delta = last ? Number((last.weight - measurements[0].weight).toFixed(1)) : 0;
  const target = targets[metric];
  const icons = [Flame, Droplets, Footprints];
  const format = (value: number) => value.toLocaleString('ru-RU');
  const gradient = React.useId().replace(/:/g, '');

  if (!active && !preview) return null;
  const week = chartData.slice(-7).map((day, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i - 6);
    const key = getLocalDateString(date);
    const value =
      metric === 0 ? (day.calories ?? 0) : metric === 1 ? loadWaterIntake(key, email) : loadSteps(key, email);
    return { key, value, day: date.toLocaleDateString('ru-RU', { weekday: 'short' }), label: day.date };
  });
  const unit = ['ккал', 'мл', 'шагов'][metric],
    max = Math.max(1, target, ...week.map((d) => d.value)) * 1.12;
  const point = week[index];

  return (
    <section className="fit-page fit-progress" inert={!active} aria-labelledby="progress-heading">
      <h2 className="fit-title" id="progress-heading">
        <TrendingUp size={23} />
        Прогресс
      </h2>
      <div className="fit-progress-grid">
        <section className="fit-week" data-metric={metric}>
          <h3>Последние 7 дней</h3>
          <div className="progress-switch">
            {['Калории', 'Вода', 'Шаги'].map((m, i) => (
              <button key={m} aria-pressed={metric === i} onClick={() => setMetric(i)}>
                {React.createElement(icons[i], { size: 15, 'aria-hidden': true })}
                {m}
              </button>
            ))}
          </div>
          <div className="progress-value">
            <strong aria-live="polite" key={point.key + metric}>
              <small>{index === 6 ? 'Сегодня' : point.label}</small>
              {point.value > 0 ? format(point.value) + ' ' + unit : 'Нет записей'}
            </strong>
            <span>
              Цель {format(target)}
              <b>{Math.round((point.value / target) * 100)}%</b>
            </span>
          </div>
          <div className="fit-bars">
            <i
              aria-hidden="true"
              className="progress-limit"
              style={{ bottom: 'calc(25px + ' + (130 * target) / max + 'px)' }}
            />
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
            Открыть дневник за {point.label} <ArrowRight size={16} />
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
                <p className="progress-stat">
                  Последний замер · {last.date} <strong>{last.weight} кг</strong>
                  {measurements.length > 1 && (
                    <span>
                      {delta > 0 ? '+' : ''}
                      {format(delta)} кг за период
                    </span>
                  )}
                </p>
                <div className="progress-plot">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id={'weight-' + gradient} x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity=".4" />
                          <stop offset="100%" stopColor="#10b981" stopOpacity=".01" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" opacity={0.2} />
                      <XAxis
                        dataKey="date"
                        minTickGap={22}
                        tick={{ fontSize: 10, fill: 'var(--dim)' }}
                        tickMargin={8}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[
                          (min: number) => Math.floor(min - 0.5),
                          (max: number) => Math.ceil(max + 0.5),
                        ]}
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
                      <Area
                        type="monotone"
                        fill={`url(#weight-${gradient})`}
                        connectNulls
                        isAnimationActive={false}
                        dataKey="weight"
                        name="Вес (кг)"
                        stroke="#10b981"
                        strokeWidth={3}
                        dot={{ r: 3.4, fill: '#10b981', stroke: 'var(--surface)', strokeWidth: 1.6 }}
                        activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                      />
                    </AreaChart>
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
            {logged.length ? (
              <>
                <p className="progress-stat">
                  Среднее за дни с записями ({logged.length}) <strong>{format(average)} ккал</strong>
                  <span>Цель {format(targets[0])}</span>
                </p>
                <div className="progress-plot">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 5, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" opacity={0.2} />
                      <XAxis
                        dataKey="date"
                        minTickGap={22}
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
                      <defs>
                        <linearGradient id={'energy-' + gradient} x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#ff8852" />
                          <stop offset="100%" stopColor="#ffc17a" />
                        </linearGradient>
                      </defs>
                      <ReferenceLine
                        y={targets[0]}
                        ifOverflow="extendDomain"
                        stroke="var(--dim)"
                        strokeDasharray="4 5"
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="calories"
                        name="Калории"
                        fill={`url(#energy-${gradient})`}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={40}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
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
