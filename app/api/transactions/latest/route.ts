import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';

// TODO: ainda devolve dados de exemplo; a Task 4 troca pelas transações reais do usuário.
export const GET = route(async () => {
  const mockTransactions = [
    {
      id: '1',
      description: 'Supermercado',
      amount: -15000, // in cents
      date: '2024-10-01',
      category: 'Alimentação',
      type: 'EXPENSE' as const,
      paymentMethodId: '1',
      status: 'PAID' as const,
    },
    {
      id: '2',
      description: 'Salário',
      amount: 450000,
      date: '2024-10-01',
      category: 'Salário',
      type: 'INCOME' as const,
      status: 'PAID' as const,
    },
    {
      id: '3',
      description: 'Gasolina',
      amount: -20000,
      date: '2024-09-30',
      category: 'Transporte',
      type: 'EXPENSE' as const,
      paymentMethodId: '2',
      status: 'PAID' as const,
    },
    {
      id: '4',
      description: 'Restaurante',
      amount: -8000,
      date: '2024-09-28',
      category: 'Alimentação',
      type: 'EXPENSE' as const,
      status: 'PAID' as const,
    },
    {
      id: '5',
      description: 'Netflix',
      amount: -3990,
      date: '2024-09-25',
      category: 'Lazer',
      type: 'EXPENSE' as const,
      status: 'PENDING' as const,
    },
  ];

  return NextResponse.json(mockTransactions);
});
