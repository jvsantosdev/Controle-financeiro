'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatCurrency, formatDatePtBR } from '@/lib/validation';
import Icon from '@/components/ui/Icon';
import AppShell from '@/components/layout/AppShell';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    type: '',
    category: '',
  });

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (filters.type) query.set('type', filters.type);
      if (filters.category) query.set('category', filters.category);

      const response = await fetch(`/api/transactions?${query.toString()}`);
      if (!response.ok) throw new Error('Não foi possível carregar as transações');

      const data = await response.json();
      setTransactions(data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [filters.type, filters.category]);

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta transação?')) return;

    try {
      const response = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Falha ao excluir transação');

      fetchTransactions();
    } catch (err: any) {
      alert('Erro ao excluir transação: ' + err.message);
    }
  };

  const categories = Array.from(new Set(transactions.map((t: any) => t.category)));

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight text-ink">
            Transações
          </h1>
          <p className="text-sm text-mute mt-1">
            Histórico completo de entradas, saídas e pagamentos.
          </p>
        </div>
        <Link
          href="/transactions/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-ink hover:opacity-90 text-page font-medium text-sm rounded-xl shadow-sm transition-all active:scale-[0.98]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span>Nova Transação</span>
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="bg-card p-4 sm:p-5 rounded-[14px] border border-line/80 shadow-xs mb-6">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
          <div className="flex-1">
            <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
              Tipo
            </label>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
            >
              <option value="">Todos os tipos</option>
              <option value="INCOME">Receitas (+)</option>
              <option value="EXPENSE">Despesas (-)</option>
            </select>
          </div>

          <div className="flex-1">
            <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
              Categoria
            </label>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
            >
              <option value="">Todas as categorias</option>
              {categories.map((cat: any) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Transactions Table Card */}
      <div className="bg-card rounded-[14px] border border-line/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-mute animate-pulse">
            Carregando transações...
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-gold bg-chip/50">
            {error}
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-12 h-12 rounded-[14px] bg-chip text-mute text-2xl flex items-center justify-center mx-auto mb-3">
              <Icon name="file" className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-ink mb-1">
              Nenhuma transação encontrada
            </p>
            <p className="text-xs text-mute max-w-sm mx-auto mb-5">
              Comece cadastrando suas primeiras entradas ou despesas para acompanhar seu fluxo.
            </p>
            <Link
              href="/transactions/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-ink hover:opacity-90 text-page font-medium text-xs rounded-xl shadow-xs transition-all"
            >
              Adicionar primeira transação
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-page/80 text-[11px] uppercase font-semibold tracking-wider text-mute border-b border-line">
                <tr>
                  <th className="px-5 py-3.5">Data</th>
                  <th className="px-5 py-3.5">Descrição</th>
                  <th className="hidden sm:table-cell px-5 py-3.5">Categoria</th>
                  <th className="px-5 py-3.5">Tipo</th>
                  <th className="px-5 py-3.5 text-right">Valor</th>
                  <th className="px-5 py-3.5 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transactions.map((transaction: any) => {
                  const isIncome = transaction.type === 'INCOME';
                  return (
                    <tr
                      key={transaction.id}
                      className="hover:bg-page/60 transition-colors"
                    >
                      <td className="px-5 py-4 whitespace-nowrap text-xs text-mute font-mono">
                        {formatDatePtBR(transaction.date)}
                      </td>
                      <td className="px-5 py-4 font-medium text-ink">
                        {transaction.description}
                      </td>
                      <td className="hidden sm:table-cell px-5 py-4 text-xs text-mute">
                        <span className="px-2.5 py-1 rounded-md bg-chip font-medium">
                          {transaction.category}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isIncome
                              ? 'bg-chip text-pos border border-line/80 '
                              : 'bg-chip text-gold '
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isIncome ? 'bg-pos' : 'bg-gold'
                            }`}
                          />
                          {isIncome ? 'Receita' : 'Despesa'}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-4 whitespace-nowrap font-bold text-right ${
                          isIncome
                            ? 'text-pos '
                            : 'text-ink '
                        }`}
                      >
                        {isIncome ? '+' : '-'} {formatCurrency(Math.abs(transaction.amount))}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-center text-xs">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/transactions/${transaction.id}`}
                            className="p-1.5 rounded-lg text-mute hover:text-gold hover:bg-chip transition-colors"
                            title="Editar"
                            aria-label="Editar"
                          >
                            <Icon name="edit" className="h-4 w-4" />
                          </Link>
                          <button
                            onClick={() => handleDelete(transaction.id)}
                            className="p-1.5 rounded-lg text-mute hover:text-gold hover:bg-chip transition-colors"
                            title="Excluir"
                            aria-label="Excluir"
                          >
                            <Icon name="trash" className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
