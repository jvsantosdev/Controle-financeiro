'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatCurrency, formatDatePtBR } from '@/lib/validation';
import { categoryIconKey } from '@/lib/ui/category-icon';
import Icon from '@/components/ui/Icon';

interface Transaction {
  id: string;
  description: string;
  amount: number;
  date: string;
  category: string;
  type: 'INCOME' | 'EXPENSE';
  status: 'PAID' | 'PENDING';
}

export default function LatestTransactionsWidget() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLatestTransactions = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/transactions/latest');
        if (!response.ok) throw new Error('Falha ao buscar transações recentes');
        const data = await response.json();
        setTransactions(data);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchLatestTransactions();
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 bg-chip rounded-[10px] animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-center text-xs text-gold">
        Não foi possível carregar os lançamentos: {error}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-sm text-mute">Nenhuma transação recente encontrada.</p>
        <Link
          href="/transactions/new"
          className="inline-block mt-3 text-xs font-semibold text-gold hover:underline"
        >
          + Adicionar primeiro lançamento
        </Link>
      </div>
    );
  }

  return (
    <div>
      {transactions.map((transaction) => {
        const isIncome = transaction.type === 'INCOME';
        return (
          <div
            key={transaction.id}
            className="flex items-center gap-3 py-3 border-t border-dashed border-line first:border-t-0"
          >
            <span className="w-8 h-8 rounded-full bg-chip text-mute flex items-center justify-center shrink-0">
              <Icon name={isIncome ? 'arrow-up' : categoryIconKey(transaction.category)} className="h-4 w-4" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm text-ink truncate">{transaction.description}</p>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-mute">
                <span className="truncate">{transaction.category}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{formatDatePtBR(transaction.date)}</span>
                {transaction.status === 'PENDING' && (
                  <span className="px-1.5 rounded text-[10px] font-medium bg-chip text-gold shrink-0">
                    Pendente
                  </span>
                )}
              </div>
            </div>

            <p
              className={`font-mono text-sm tracking-tight shrink-0 ${isIncome ? 'text-pos' : 'text-gold'}`}
            >
              {isIncome ? '+' : '−'} {formatCurrency(Math.abs(transaction.amount))}
            </p>
          </div>
        );
      })}

      <div className="pt-3 text-center">
        <Link href="/transactions" className="text-xs font-semibold text-mute hover:text-ink transition-colors">
          Ver histórico completo de transações
        </Link>
      </div>
    </div>
  );
}
