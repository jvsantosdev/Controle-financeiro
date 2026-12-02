'use client';

import { formatCurrency, formatDatePtBR } from '@/lib/validation';

interface GoalCardProps {
  goal: {
    id: string;
    name: string;
    targetAmount: number;
    currentAmount: number;
    deadline: string;
    createdAt: string;
  };
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAddAmount?: (id: string) => void;
}

export default function GoalCard({ goal, onEdit, onDelete, onAddAmount }: GoalCardProps) {
  const progress = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
  const remaining = goal.targetAmount - goal.currentAmount;
  const daysRemaining = Math.max(0, Math.ceil((new Date(goal.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  const isCompleted = goal.currentAmount >= goal.targetAmount;
  const isExpired = !isCompleted && new Date(goal.deadline) < new Date();

  const statusBadge = isCompleted ? (
    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-chip text-pos border border-line/60">
      Concluída
    </span>
  ) : isExpired ? (
    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-chip text-gold border border-line/60">
      Expirada
    </span>
  ) : (
    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-chip text-gold border border-line/60">
      Em andamento
    </span>
  );

  return (
    <div className="bg-card p-6 rounded-[14px] border border-line/80 shadow-xs hover:border-line transition-all flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-bold text-base text-ink">
              {goal.name}
            </h3>
            <p className="text-xs text-mute mt-0.5">
              Prazo: {formatDatePtBR(goal.deadline)} • {daysRemaining} dias restantes
            </p>
          </div>
          {statusBadge}
        </div>

        {/* Progress bar */}
        <div className="mt-4 mb-5">
          <div className="flex justify-between items-baseline text-xs mb-1.5">
            <span className="font-extrabold text-ink text-sm">
              {formatCurrency(goal.currentAmount)}
            </span>
            <span className="text-mute text-xs">
              Meta: {formatCurrency(goal.targetAmount)} ({progress}%)
            </span>
          </div>

          <div className="h-2 w-full bg-chip rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isCompleted
                  ? 'bg-pos'
                  : isExpired
                  ? 'bg-gold'
                  : 'bg-pos'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Info pills */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="p-3 rounded-[14px] bg-page border border-line">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
              Acumulado
            </span>
            <p className="text-sm font-bold text-ink mt-0.5">
              {formatCurrency(goal.currentAmount)}
            </p>
          </div>

          <div className="p-3 rounded-[14px] bg-page border border-line">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">
              {isCompleted ? 'Superávit' : 'Faltam'}
            </span>
            <p className="text-sm font-bold text-ink mt-0.5">
              {formatCurrency(Math.max(0, remaining))}
            </p>
          </div>
        </div>
      </div>

      {/* Action footer */}
      <div className="pt-3 border-t border-line flex items-center justify-between">
        <div className="flex items-center gap-1">
          {onEdit && (
            <button
              onClick={() => onEdit(goal.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg text-mute hover:bg-chip transition-colors"
            >
              Editar
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(goal.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg text-gold hover:bg-chip transition-colors"
            >
              Excluir
            </button>
          )}
        </div>

        {onAddAmount && !isCompleted && !isExpired && (
          <button
            onClick={() => onAddAmount(goal.id)}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-ink hover:opacity-90 text-page transition-all shadow-xs"
          >
            + Aportar
          </button>
        )}
      </div>
    </div>
  );
}
