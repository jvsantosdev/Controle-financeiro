import { z } from 'zod';
import { normalizeCategory } from '@/lib/finance/categories';

export function validateEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'A senha deve ter pelo menos 8 caracteres' };
  }
  return { valid: true };
}

export function formatCurrency(amountInCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(amountInCents / 100);
}

export const transactionSchema = z.object({
  description: z.string().min(1, 'Descrição é obrigatória'),
  amount: z.number().int().positive('Valor deve ser positivo'),
  date: z.string().datetime('Data inválida'),
  category: z.string().trim().min(1, 'Categoria é obrigatória').transform(normalizeCategory),
  type: z.enum(['INCOME', 'EXPENSE']),
  // O formulário manda '' quando nenhum método é escolhido: isso vira "sem método" (na edição, tira o atual).
  // Campo ausente não mexe no que está gravado.
  paymentMethodId: z
    .string()
    .nullish()
    .transform((v) => (v === '' ? null : v)),
  status: z.enum(['PAID', 'PENDING']).default('PAID'),
  notes: z.string().optional(),
});

export const updateTransactionSchema = transactionSchema.partial();

export const paymentMethodSchema = z.object({
  type: z.enum(['CREDIT_CARD', 'DEBIT_CARD', 'PIX', 'CASH', 'OTHER']),
  name: z.string().min(1, 'Nome é obrigatório'),
  owner: z.enum(['PERSONAL', 'BUSINESS']).optional(),
  closingDay: z.number().int().min(1).max(31).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
});

export const updatePaymentMethodSchema = paymentMethodSchema.partial();

export const budgetSchema = z.object({
  category: z.string().trim().min(1, 'Categoria é obrigatória').transform(normalizeCategory),
  limit: z.number().int().positive('Limite deve ser positivo'),
  month: z.string().datetime('Mês inválida'),
});

export const updateBudgetSchema = budgetSchema.partial();

export const goalSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  targetAmount: z.number().int().positive('Valor alvo deve ser positivo'),
  currentAmount: z.number().int().nonnegative('Valor atual não pode ser negativo'),
  deadline: z.string().datetime('Prazo inválido'),
});

export const updateGoalSchema = goalSchema.partial();

/** Dia gravado (datas só-dia ficam no dia certo em UTC), igual em qualquer fuso do navegador. */
export function formatDatePtBR(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export function parseCurrencyToCents(value: string): number {
  // Convert BRL currency string to cents
  const cleaned = value.replace(/[^\d,-]/g, '').replace(',', '.');
  const floatValue = parseFloat(cleaned);
  return Math.round(floatValue * 100);
}

export function getZodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message || 'Dados inválidos';
}

const realDate = (value: string) => {
  const dt = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === value;
};

export const printConfirmItemSchema = z.object({
  description: z.string().trim().min(1, 'Descrição é obrigatória').max(200, 'Descrição muito longa'),
  amount: z.number().int().positive('Valor deve ser positivo').max(2_147_483_647, 'Valor muito alto'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
    .refine(realDate, 'Data inválida'),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido')
    .nullish(),
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().trim().min(1, 'Categoria é obrigatória').max(200, 'Categoria muito longa').transform(normalizeCategory),
  status: z.enum(['PAID', 'PENDING']),
  paymentMethodId: z.string().nullish(),
  force: z.boolean().optional(),
});

export const printConfirmSchema = z.object({
  items: z.array(printConfirmItemSchema).min(1, 'Nenhum item para importar').max(200, 'Máximo de 200 itens'),
});
