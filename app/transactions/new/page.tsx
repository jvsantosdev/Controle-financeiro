'use client';

import TransactionForm from '@/components/transactions/TransactionForm';
import AppShell from '@/components/layout/AppShell';
import Link from 'next/link';

export default function NewTransactionPage() {
  return (
    <AppShell>
      <div className="max-w-3xl">
        <div className="mb-8">
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-mute hover:text-mute mb-3 transition-colors"
          >
            ← Voltar para transações
          </Link>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight text-ink">
            Nova Transação
          </h1>
          <p className="text-sm text-mute mt-1">
            Preencha os detalhes da entrada ou saída.
          </p>
        </div>

        <div className="bg-card p-6 sm:p-8 rounded-[14px] border border-line/80 shadow-xs">
          <TransactionForm />
        </div>
      </div>
    </AppShell>
  );
}
