import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';

// TODO: ainda devolve dados de exemplo; a Task 4 troca pelos dados reais do usuário.
export const GET = route(async () => {
  const mockSummary = {
    totalBalance: 125000, // in cents
    monthlyIncome: 450000,
    monthlyExpenses: 325000,
    pendingTransactions: 3,
    paymentMethodsCount: 2,
    upcomingBills: 150000, // in cents
  };

  return NextResponse.json(mockSummary);
});
