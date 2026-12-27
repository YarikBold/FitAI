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

interface ProgressChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  weights: WeightLog[];
  meals: MealLog[];
}

export const ProgressChartModal: React.FC<ProgressChartModalProps> = ({
  isOpen,
  onClose,
  weights,
  meals,
}) => {
  // Process data for the last 30 days
  const chartData = useMemo(() => {
    const data: Record<string, { date: string; weight?: number; calories?: number }> = {};
    const today = new Date();

    // Initialize last 30 days
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      // Format as YYYY-MM-DD
      const dateStr = d.toISOString().split('T')[0];
      // Format for display DD.MM
      const displayDate = `${d.getDate().toString().padStart(2, '0')}.${(d.getMonth() + 1).toString().padStart(2, '0')}`;

      data[dateStr] = { date: displayDate };
    }

    // Aggregate weights
    weights.forEach((w) => {
      if (data[w.date]) {
        // Keep the latest weight if multiple per day
        data[w.date].weight = w.weight_kg;
      }
    });

    // Aggregate calories
    meals.forEach((m) => {
      if (data[m.date]) {
        data[m.date].calories = (data[m.date].calories || 0) + m.calories;
      }
    });

    // Fill missing weight values with the last known weight (forward fill)
    let lastKnownWeight: number | undefined = undefined;

    // First pass to find the earliest known weight in the period (if missing on day 0)
    for (const w of [...weights].sort((a, b) => a.date.localeCompare(b.date))) {
      if (w.date < Object.keys(data)[0]) {
        lastKnownWeight = w.weight_kg;
      }
    }

    return Object.values(data).map((day) => {
      if (day.weight !== undefined) {
        lastKnownWeight = day.weight;
      } else if (lastKnownWeight !== undefined) {
        day.weight = lastKnownWeight;
      }
      return day;
    });
  }, [weights, meals]);

  if (!isOpen) return null;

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
              Статистика (30 дней)
            </h2>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Charts Container */}
          <div className="p-4 overflow-y-auto space-y-6 flex-1">
            {/* Weight Chart */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                Динамика веса (кг)
              </h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#cbd5e1" opacity={0.2} />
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
                      type="monotone"
                      dataKey="weight"
                      name="Вес (кг)"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Calories Chart */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" />
                Калории (ккал)
              </h3>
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
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
