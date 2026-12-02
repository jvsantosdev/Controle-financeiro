'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '@/lib/validation';

export interface IncomeExpenseData {
  month: string;
  income: number;
  expenses: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; dataKey: string }>;
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card text-ink p-3.5 rounded-[14px] shadow-xl border border-line backdrop-blur-sm text-xs">
        <p className="font-medium mb-2 text-mute">{label}</p>
        <div className="space-y-1">
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <span className={entry.dataKey === 'income' ? 'text-pos' : 'text-gold'}>
                {entry.dataKey === 'income' ? 'Receitas' : 'Despesas'}:
              </span>
              <span className="font-semibold">{formatCurrency(entry.value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

export default function IncomeExpenseChart({ data }: { data: IncomeExpenseData[] }) {
  const hasData = data.some((m) => m.income > 0 || m.expenses > 0);

  return (
    <div className="bg-card p-6 sm:p-7 rounded-[14px] border border-line/80 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
        <div>
          <h3 className="font-serif text-xl text-ink">
            Receitas vs Despesas
          </h3>
          <p className="text-xs text-mute mt-0.5">
            Fluxo comparativo dos últimos 6 meses
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-mute">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-pos" />
            <span>Receitas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-gold" />
            <span>Despesas</span>
          </div>
        </div>
      </div>

      <div className="h-64 w-full">
        {!hasData ? (
          <div className="h-full flex items-center justify-center text-sm text-mute">
            Sem dados neste período
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'currentColor', fontSize: 12 }}
                className="text-mute"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'currentColor', fontSize: 11 }}
                tickFormatter={(value) => `${(value / 100000).toFixed(0)}k`}
                className="text-mute"
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="income"
                fill="var(--pos)"
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="expenses"
                fill="var(--gold)"
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
