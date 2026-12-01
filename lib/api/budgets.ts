import { prisma } from '@/lib/db';
import { badRequest, HttpError } from '@/lib/api/route';
import { categoryKey } from '@/lib/finance/categories';
import { budgetMonthRange, parseMonthParam } from '@/lib/finance/dates';

/** Mês de referência de `?month=` ou do campo `month` (ver `parseMonthParam`); 400 se não for um mês. */
export function monthParamOrBadRequest(value: string | null | undefined): Date {
  const ref = parseMonthParam(value);
  if (!ref) throw badRequest('Mês inválido');
  return ref;
}

/**
 * 409 se o usuário já tem, no mês de `ref`, um orçamento de categoria equivalente
 * (mesma `categoryKey`: sem acento nem caixa). `ignoreId` exclui o próprio orçamento na edição.
 */
export async function assertNoDuplicateBudget(
  userId: string,
  category: string,
  ref: Date,
  ignoreId?: string,
): Promise<void> {
  const budgets = await prisma.budget.findMany({
    where: { userId, month: budgetMonthRange(ref), ...(ignoreId ? { NOT: { id: ignoreId } } : {}) },
    select: { category: true },
  });
  const key = categoryKey(category);
  if (budgets.some((b) => categoryKey(b.category) === key)) {
    throw new HttpError(409, 'Já existe um orçamento para esta categoria neste mês');
  }
}
