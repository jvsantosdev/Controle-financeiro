'use client';

import { useState, useEffect } from 'react';
import BudgetCard from '@/components/budgets/BudgetCard';
import BudgetForm from '@/components/budgets/BudgetForm';
import { formatCurrency } from '@/lib/validation';
import Icon from '@/components/ui/Icon';
import AppShell from '@/components/layout/AppShell';
import { todayInputSP } from '@/lib/finance/dates';

interface Budget {
  id: string;
  category: string;
  limit: number;
  spent: number;
  remaining: number;
  progress: number;
  month: string;
}

interface BudgetSummary {
  month: string;
  budgets: Budget[];
  summary: {
    totalLimit: number;
    totalSpent: number;
    overallProgress: number;
    budgetCount: number;
  };
}

export default function BudgetsPage() {
  const [budgetSummary, setBudgetSummary] = useState<BudgetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState('');

  useEffect(() => {
    setSelectedMonth(todayInputSP().substring(0, 7));
  }, []);

  useEffect(() => {
    if (selectedMonth) {
      fetchBudgets();
    }
  }, [selectedMonth]);

  const fetchBudgets = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/budgets/summary?month=${selectedMonth}-01`);
      if (!response.ok) throw new Error('Falha ao carregar orçamentos');
      const data = await response.json();
      setBudgetSummary(data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBudget = async (data: { category: string; limit: number; month: string }) => {
    try {
      const response = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Falha ao criar orçamento');
      }

      setShowForm(false);
      fetchBudgets();
    } catch (err: any) {
      throw err;
    }
  };

  const handleEditBudget = async (data: { category: string; limit: number; month: string }) => {
    if (!editingBudgetId) return;

    try {
      const response = await fetch(`/api/budgets/${editingBudgetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Falha ao atualizar orçamento');
      }

      setEditingBudgetId(null);
      fetchBudgets();
    } catch (err: any) {
      throw err;
    }
  };

  const handleDeleteBudget = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este orçamento?')) return;

    try {
      const response = await fetch(`/api/budgets/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Falha ao excluir orçamento');
      }

      fetchBudgets();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEditClick = (id: string) => {
    const budget = budgetSummary?.budgets.find((b) => b.id === id);
    if (budget) {
      setEditingBudgetId(id);
      setShowForm(true);
    }
  };

  const currentMonthName = selectedMonth
    ? new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight text-ink">
            Orçamentos Mensais
          </h1>
          <p className="text-sm text-mute mt-1">
            Defina limites máximos por categoria para economizar de forma consistente.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 bg-card border border-line rounded-xl text-xs font-semibold text-ink shadow-xs focus:ring-2 focus:ring-gold outline-none"
          />
          <button
            onClick={() => {
              setEditingBudgetId(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-ink hover:opacity-90 text-page font-medium text-sm rounded-xl shadow-sm transition-all active:scale-[0.98]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            <span>Novo Orçamento</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="bg-card p-6 rounded-[14px] border border-line/80 animate-pulse h-32"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-4 mb-8 bg-chip text-gold rounded-xl text-sm">{error}</div>
      ) : budgetSummary ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          <div className="bg-card p-6 rounded-[14px] border border-line/80 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-mute block mb-2">
              Teto Total Estipulado
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold text-gold">
              {formatCurrency(budgetSummary.summary.totalLimit)}
            </p>
            <p className="text-xs text-mute mt-2">
              Distribuído em {budgetSummary.summary.budgetCount} categorias
            </p>
          </div>

          <div className="bg-card p-6 rounded-[14px] border border-line/80 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-mute block mb-2">
              Consumido no Mês
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold text-pos">
              {formatCurrency(budgetSummary.summary.totalSpent)}
            </p>
            <p className="text-xs text-mute mt-2 capitalize">
              Referente a {currentMonthName}
            </p>
          </div>

          <div className="bg-card p-6 rounded-[14px] border border-line/80 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-mute block mb-2">
              Consumo do Limite
            </span>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex-1 h-2.5 bg-chip rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    budgetSummary.summary.overallProgress > 90
                      ? 'bg-gold'
                      : budgetSummary.summary.overallProgress > 70
                      ? 'bg-gold'
                      : 'bg-pos'
                  }`}
                  style={{ width: `${Math.min(budgetSummary.summary.overallProgress, 100)}%` }}
                />
              </div>
              <span className="text-lg font-bold text-ink">
                {budgetSummary.summary.overallProgress}%
              </span>
            </div>
            <p className="text-xs text-mute">
              {budgetSummary.summary.overallProgress >= 100
                ? 'Limite global atingido'
                : 'Dentro da margem planejada'}
            </p>
          </div>
        </div>
      ) : null}

      {/* Categories Grid */}
      {loading ? null : budgetSummary && budgetSummary.budgets.length === 0 ? (
        <div className="bg-card p-16 rounded-[14px] border border-line/80 text-center shadow-xs">
          <div className="w-12 h-12 rounded-[14px] bg-chip text-gold flex items-center justify-center mx-auto mb-3">
            <Icon name="pie" className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-ink mb-1">
            Nenhum orçamento para este mês
          </p>
          <p className="text-xs text-mute max-w-sm mx-auto mb-5">
            Crie limites para categorias como Alimentação, Transporte ou Lazer.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2.5 bg-ink hover:opacity-90 text-page text-xs font-semibold rounded-xl shadow-xs"
          >
            Criar primeiro orçamento
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgetSummary?.budgets.map((budget) => (
            <BudgetCard
              key={budget.id}
              budget={budget}
              onEdit={handleEditClick}
              onDelete={handleDeleteBudget}
            />
          ))}
        </div>
      )}

      {/* Modal / Form overlay */}
      {(showForm || editingBudgetId) && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-card rounded-[14px] shadow-xl max-w-md w-full border border-line/80 p-6 sm:p-8">
            <div className="flex justify-between items-center mb-6 pb-3 border-b border-line">
              <h2 className="text-lg font-serif font-medium text-ink">
                {editingBudgetId ? 'Editar Orçamento' : 'Novo Orçamento'}
              </h2>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditingBudgetId(null);
                }}
                className="text-mute hover:text-mute"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <BudgetForm
              initialData={
                editingBudgetId
                  ? budgetSummary?.budgets.find((b) => b.id === editingBudgetId)
                  : undefined
              }
              onSubmit={editingBudgetId ? handleEditBudget : handleCreateBudget}
              onCancel={() => {
                setShowForm(false);
                setEditingBudgetId(null);
              }}
              isEditing={!!editingBudgetId}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}
