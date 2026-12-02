import { samePlace } from '@/lib/finance/places';

export interface PurchaseKey {
  description: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  time: string | null;
}

export interface ExistingTransaction {
  description: string;
  amount: number;
  date: Date;
  purchaseTime: string | null;
}

/** Mesmo gasto: data, valor e local iguais; horários só conflitam se ambos existirem e diferirem. */
export function isSamePurchase(a: PurchaseKey, b: PurchaseKey): boolean {
  if (a.date !== b.date || a.amount !== b.amount) return false;
  if (a.time && b.time && a.time !== b.time) return false;
  return samePlace(a.description, b.description);
}

/** Para cada item, true se já existe uma transação igual ou um item anterior da lista igual. */
export function markDuplicates(items: PurchaseKey[], existing: ExistingTransaction[]): boolean[] {
  const known: PurchaseKey[] = existing.map((tx) => ({
    description: tx.description,
    amount: tx.amount,
    date: tx.date.toISOString().slice(0, 10),
    time: tx.purchaseTime,
  }));
  return items.map((item) => {
    const duplicate = known.some((other) => isSamePurchase(item, other));
    known.push(item);
    return duplicate;
  });
}
