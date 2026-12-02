import { z } from 'zod';
import { categoryKey, normalizeCategory } from '@/lib/finance/categories';

export type PrintKind = 'EXPENSE' | 'INCOME' | 'REFUND' | 'BILL_PAYMENT';

export const aiItemSchema = z.object({
  description: z.string().trim().min(1),
  amount: z.number().positive(),
  day: z.number().int().min(1).max(31),
  month: z.number().int().min(1).max(12),
  year: z.number().int().nullable(),
  time: z.string().nullable(),
  kind: z.enum(['EXPENSE', 'INCOME', 'REFUND', 'BILL_PAYMENT']),
  category: z.string(),
  installment: z
    .object({ current: z.number().int().min(1), total: z.number().int().min(2) })
    .nullable(),
});

export interface PrintItem {
  description: string;
  /** centavos */
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  time: string | null;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  isNewCategory: boolean;
  ignored: 'BILL_PAYMENT' | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

function validDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Monta YYYY-MM-DD; sem ano, usa o ano de `today` (ou o anterior se cair no futuro). Null se a data não existe. */
export function resolveReceiptDate(
  day: number,
  month: number,
  year: number | null,
  today: string,
): string | null {
  const fmt = (y: number) => `${y}-${pad(month)}-${pad(day)}`;
  if (year !== null) return validDate(year, month, day) ? fmt(year) : null;
  const todayYear = Number(today.slice(0, 4));
  const current = validDate(todayYear, month, day) ? fmt(todayYear) : null;
  if (current && current <= today) return current;
  const prev = todayYear - 1;
  if (validDate(prev, month, day)) return fmt(prev);
  return null;
}

/** Aceita H:MM ou HH:MM válido e devolve HH:MM; qualquer outra coisa vira null. */
function normalizeTime(raw: string | null): string | null {
  const m = raw?.trim().match(/^([0-9]{1,2}):([0-9]{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? `${pad(h)}:${pad(min)}` : null;
}

export function buildPrintItems(
  rawItems: unknown[],
  ctx: { today: string; categories: string[] },
): { items: PrintItem[]; warnings: string[] } {
  const items: PrintItem[] = [];
  const warnings: string[] = [];
  const known = new Map<string, string>();
  for (const c of ctx.categories) {
    const n = normalizeCategory(c);
    if (n && !known.has(categoryKey(n))) known.set(categoryKey(n), c.trim().replace(/\s+/g, ' '));
  }

  rawItems.forEach((raw, i) => {
    const label = `Item ${i + 1} ignorado`;
    const parsed = aiItemSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue.path.join('.');
      warnings.push(`${label}: ${path ? `${path} ` : ''}${issue.message}`);
      return;
    }
    const v = parsed.data;
    const cents = Math.round(v.amount * 100);
    if (cents < 1) {
      warnings.push(`${label}: valor menor que R$ 0,01`);
      return;
    }
    const date = resolveReceiptDate(v.day, v.month, v.year, ctx.today);
    if (!date) {
      warnings.push(`${label}: data inexistente (${v.day}/${v.month})`);
      return;
    }

    let description = v.description;
    if (v.installment) {
      const tag = `(${v.installment.current}/${v.installment.total})`;
      if (!description.includes(tag)) description = `${description} ${tag}`;
    }

    const normalized = normalizeCategory(v.category) || 'Outros';
    const existing = known.get(categoryKey(normalized));

    items.push({
      description,
      amount: cents,
      date,
      time: normalizeTime(v.time),
      type: v.kind === 'INCOME' || v.kind === 'REFUND' ? 'INCOME' : 'EXPENSE',
      category: existing ?? normalized,
      isNewCategory: !existing,
      ignored: v.kind === 'BILL_PAYMENT' ? 'BILL_PAYMENT' : null,
    });
  });

  return { items, warnings };
}
