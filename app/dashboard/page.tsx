'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatCurrency } from '@/lib/validation';
import IncomeExpenseChart, { type IncomeExpenseData } from '@/components/dashboard/IncomeExpenseChart';
import CategoryDistributionChart, { type CategoryAmount } from '@/components/dashboard/CategoryDistributionChart';
import LatestTransactionsWidget from '@/components/dashboard/LatestTransactionsWidget';
import AppShell from '@/components/layout/AppShell';
import Icon, { type IconName } from '@/components/ui/Icon';
import Sparkline from '@/components/ui/Sparkline';
import { monthDelta, netSeries, savingsRate } from '@/lib/finance/dashboard-view';
import type { DashboardSummary } from '@/lib/finance/dashboard';

/** Separa o símbolo da moeda do valor para dar destaque ao número. */
function splitMoney(cents: number): { symbol: string; value: string } {
  const text = formatCurrency(cents);
  const m = text.match(/^(-?R\$)\s*([\s\S]*)$/);
  return m ? { symbol: m[1], value: m[2] } : { symbol: '', value: text };
}

const QUICK_ACTIONS: { href: string; icon: IconName; title: string; hint: string }[] = [
  { href: '/transactions/new', icon: 'plus', title: 'Nova transação', hint: 'Entrada ou saída' },
  { href: '/cards', icon: 'card', title: 'Meus cartões', hint: 'Gerenciar faturas' },
  { href: '/budgets', icon: 'pie', title: 'Orçamentos', hint: 'Limites por categoria' },
  { href: '/goals', icon: 'target', title: 'Metas', hint: 'Acompanhar poupança' },
];

export default function DashboardPage() {
  const { data: session } = useSession();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [incomeExpense, setIncomeExpense] = useState<IncomeExpenseData[]>([]);
  const [categories, setCategories] = useState<CategoryAmount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/dashboard/summary');
        if (!response.ok) throw new Error('Não foi possível carregar o resumo financeiro');
        const data = await response.json();
        setSummary(data.summary);
        setIncomeExpense(data.incomeExpense);
        setCategories(data.categories);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, []);

  const userName = session?.user?.name || session?.user?.email?.split('@')[0] || 'Usuário';
  const delta = monthDelta(incomeExpense);
  const economy = summary ? savingsRate(summary.monthlyIncome, summary.monthlyExpenses) : null;
  const balance = summary ? splitMoney(summary.totalBalance) : null;

  return (
    <AppShell>
      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl sm:text-4xl tracking-tight text-ink">Olá, {userName}</h1>
        <p className="text-sm sm:text-base text-mute mt-1">Aqui está o panorama da sua vida financeira.</p>
      </div>

      {loading ? (
        <div className="space-y-4 mb-8">
          <div className="bg-card rounded-[14px] border border-line animate-pulse h-40" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-card rounded-[14px] border border-line animate-pulse h-24" />
            <div className="bg-card rounded-[14px] border border-line animate-pulse h-24" />
          </div>
        </div>
      ) : error ? (
        <div className="p-4 mb-8 bg-chip border border-line text-gold rounded-[10px] text-sm">{error}</div>
      ) : summary && balance ? (
        <div className="space-y-4 mb-8">
          {/* Saldo */}
          <div className="bg-card rounded-[14px] border border-line p-6 sm:p-8 flex items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-2">Saldo disponível</p>
              <p className="font-serif italic text-4xl sm:text-6xl leading-none tracking-tight text-ink break-words">
                {balance.symbol && (
                  <span className="not-italic font-sans text-base sm:text-xl text-mute mr-1.5">{balance.symbol}</span>
                )}
                {balance.value}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {delta && (
                  <span
                    className={`font-mono text-[11px] px-2.5 py-1 rounded-full bg-chip ${
                      delta.direction === 'down' ? 'text-gold' : 'text-pos'
                    }`}
                  >
                    {delta.direction === 'down' ? '▼' : delta.direction === 'up' ? '▲' : '■'}{' '}
                    {Math.abs(delta.pct).toLocaleString('pt-BR')}% resultado do mês vs. anterior
                  </span>
                )}
                <span className="text-xs text-mute">Patrimônio líquido em caixa</span>
              </div>
            </div>
            <Sparkline values={netSeries(incomeExpense)} className="hidden sm:block w-40 lg:w-52 h-14 shrink-0" />
          </div>

          {/* Entradas e saídas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-card rounded-[14px] border border-line p-5">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-2">Entradas (mês)</p>
              <p className="font-mono text-2xl tracking-tight text-pos flex items-center gap-2">
                <Icon name="arrow-up" className="h-5 w-5 shrink-0" />
                {formatCurrency(summary.monthlyIncome)}
              </p>
              <p className="text-xs text-mute mt-2">Total creditado neste mês</p>
            </div>
            <div className="bg-card rounded-[14px] border border-line p-5">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-2">Saídas (mês)</p>
              <p className="font-mono text-2xl tracking-tight text-gold flex items-center gap-2">
                <Icon name="arrow-down" className="h-5 w-5 shrink-0" />
                {formatCurrency(summary.monthlyExpenses)}
              </p>
              <p className="text-xs text-mute mt-2">Total gasto no período</p>
            </div>
          </div>

          {/* Indicadores menores */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-card rounded-[14px] border border-line p-4 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-chip text-mute flex items-center justify-center shrink-0">
                <Icon name="card" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.1em] text-mute">Faturas a pagar</p>
                <p className="font-mono text-base tracking-tight text-ink truncate">{formatCurrency(summary.upcomingBills)}</p>
              </div>
            </div>
            <div className="bg-card rounded-[14px] border border-line p-4 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-chip text-mute flex items-center justify-center shrink-0">
                <Icon name="clock" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.1em] text-mute">Pendentes</p>
                <p className="font-mono text-base text-ink">{summary.pendingTransactions}</p>
              </div>
            </div>
            <div className="bg-card rounded-[14px] border border-line p-4 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-chip text-mute flex items-center justify-center shrink-0">
                <Icon name="coin" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.1em] text-mute">Métodos ativos</p>
                <p className="font-mono text-base text-ink">{summary.paymentMethodsCount}</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Ações rápidas */}
      <div className="mb-8">
        <h2 className="font-serif text-xl text-ink mb-4">Ações rápidas</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {QUICK_ACTIONS.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="p-4 rounded-[14px] bg-card border border-line hover:border-gold transition-colors flex flex-col items-center text-center"
            >
              <span className="w-10 h-10 rounded-full bg-chip text-gold flex items-center justify-center mb-2">
                <Icon name={a.icon} className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold text-ink">{a.title}</span>
              <span className="text-xs text-mute mt-0.5">{a.hint}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Gráficos */}
      <div className="mb-8">
        <h2 className="font-serif text-xl text-ink mb-4">Análise financeira</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <IncomeExpenseChart data={incomeExpense} />
          <CategoryDistributionChart data={categories} />
        </div>
      </div>

      {/* Últimas transações e dicas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card p-6 rounded-[14px] border border-line">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-xl text-ink">Últimas transações</h2>
            <Link href="/transactions" className="text-xs font-semibold text-gold hover:underline">
              Ver todas →
            </Link>
          </div>
          <LatestTransactionsWidget />
        </div>

        <div className="bg-card p-6 rounded-[14px] border border-line flex flex-col justify-between">
          <div>
            <h2 className="font-serif text-xl text-ink mb-4">Boas práticas</h2>
            <div className="space-y-3">
              <div className="p-3.5 rounded-[10px] bg-chip">
                <p className="text-xs font-semibold text-ink mb-1">Regra dos 50-30-20</p>
                <p className="text-xs text-mute leading-relaxed">
                  Reserve 50% para necessidades, 30% para desejos pessoais e 20% para suas metas financeiras.
                </p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-chip">
                <p className="text-xs font-semibold text-ink mb-1">Fundo de emergência</p>
                <p className="text-xs text-mute leading-relaxed">
                  Busque acumular entre 3 e 6 meses de despesas fixas para imprevistos.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-line text-center">
            <Link href="/goals" className="text-xs font-semibold text-mute hover:text-ink transition-colors">
              Planejar nova meta de poupança →
            </Link>
          </div>
        </div>
      </div>

      {/* Fita de resumo */}
      {summary && (
        <div className="mt-8 pt-4 border-t border-line flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] text-mute">
          <span>
            ENTRADAS <span className="text-pos">▲ {formatCurrency(summary.monthlyIncome)}</span>
          </span>
          <span>
            SAÍDAS <span className="text-gold">▼ {formatCurrency(summary.monthlyExpenses)}</span>
          </span>
          {economy !== null && (
            <span>
              ECONOMIA <span className="text-ink">{economy.toLocaleString('pt-BR')}%</span>
            </span>
          )}
        </div>
      )}
    </AppShell>
  );
}
