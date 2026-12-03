'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '@/lib/validation';

export interface CategoryAmount {
  category: string;
  amount: number;
}

interface CategoryData {
  name: string;
  value: number;
  color: string;
}

// Tons de dourado e verde-musgo (sem azul/roxo); as duas primeiras seguem o tema.
const COLORS = ['var(--gold)', 'var(--pos)', '#B88A3C', '#5E7A63', '#8A6E3B', '#9AA08A'];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CategoryData }>;
}

const CustomTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-card text-ink p-3 rounded-[14px] shadow-xl border border-line backdrop-blur-sm text-xs">
        <p className="font-semibold text-ink flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: data.color }} aria-hidden="true" />
          {data.name}
        </p>
        <p className="font-mono font-medium mt-0.5 text-ink">
          {formatCurrency(data.value)}
        </p>
      </div>
    );
  }
  return null;
};

export default function CategoryDistributionChart({ data }: { data: CategoryAmount[] }) {
  const chartData: CategoryData[] = data.map((item, index) => ({
    name: item.category,
    value: item.amount,
    color: COLORS[index % COLORS.length],
  }));
  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="bg-card p-6 sm:p-7 rounded-[14px] border border-line/80 shadow-xs">
      <div className="mb-6">
        <h3 className="font-serif text-xl text-ink">
          Gastos por categoria
        </h3>
        <p className="text-xs text-mute mt-0.5">
          Distribuição proporcional no mês corrente
        </p>
      </div>

      {total === 0 ? (
        <div className="h-56 w-full flex items-center justify-center text-sm text-mute">
          Sem dados neste período
        </div>
      ) : (
        <>
          <div className="h-56 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            {/* Center label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] uppercase font-semibold text-mute">
                Total
              </span>
              <span className="font-mono text-xs font-medium text-ink">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          {/* Categories Grid */}
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {chartData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between p-2 rounded-[10px] bg-page border border-line"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-mute truncate">
                    {item.name}
                  </span>
                </div>
                <span className="font-semibold text-ink flex-shrink-0 pl-1">
                  {Math.round((item.value / total) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
