'use client';

import { formatCurrency } from '@/lib/validation';

interface BudgetCardProps {
  budget: {
    id: string;
    category: string;
    limit: number;
    spent: number;
    remaining: number;
    progress: number;
    month: string;
  };
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export default function BudgetCard({ budget, onEdit, onDelete }: BudgetCardProps) {
  const isOver = budget.spent > budget.limit;
  const isWarning = budget.progress >= 80 && !isOver;

  const barColor = isOver
    ? 'bg-gold'
    : isWarning
    ? 'bg-gold/60'
    : 'bg-pos';

  // Estourado: selo cheio em dourado; atenção: só texto dourado.
  const badgeColor = isOver
    ? 'bg-gold text-page border border-gold'
    : isWarning
    ? 'bg-chip text-gold border border-line/60'
    : 'bg-chip text-pos border border-line/60';

  return (
    <div className="bg-card p-6 rounded-[14px] border border-line/80 shadow-xs hover:border-line transition-all">
      <div className="flex items-start justify-between mb-4">
        <div>
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold mb-2 ${badgeColor}`}>
            {budget.category}
          </span>
          <p className="text-xs text-mute">
            {new Date(budget.month).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {onEdit && (
            <button
              onClick={() => onEdit(budget.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg text-mute hover:bg-chip transition-colors"
            >
              Editar
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(budget.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg text-gold hover:bg-chip transition-colors"
            >
              Excluir
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {/* Progress Section */}
        <div>
          <div className="flex justify-between items-baseline text-xs mb-1.5">
            <span className="font-semibold text-ink">
              {formatCurrency(budget.spent)}
            </span>
            <span className="text-mute">
              de {formatCurrency(budget.limit)} ({budget.progress}%)
            </span>
          </div>

          <div className="h-2 w-full bg-chip rounded-full overflow-hidden">
            <div
              className={`h-full ${barColor} rounded-full transition-all duration-500`}
              style={{ width: `${Math.min(budget.progress, 100)}%` }}
            />
          </div>
        </div>

        {/* Stats Pill Row */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="p-3 rounded-[14px] bg-page border border-line">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
              Limite
            </span>
            <p className="text-sm font-bold text-ink mt-0.5">
              {formatCurrency(budget.limit)}
            </p>
          </div>

          <div className="p-3 rounded-[14px] bg-page border border-line">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
              {isOver ? 'Excedente' : 'Disponível'}
            </span>
            <p
              className={`text-sm font-bold mt-0.5 ${
                isOver ? 'text-gold ' : 'text-pos '
              }`}
            >
              {formatCurrency(Math.abs(budget.remaining))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
