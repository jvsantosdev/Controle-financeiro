import { categoryKey } from '@/lib/finance/categories';

const ACQUIRER_PREFIX = /^(?:ifd|pag|mp|pg|ec|sq|zp)\s*\*\s*/;
const INSTALLMENT = /\(\s*(\d+)\s*\/\s*(\d+)\s*\)/;

/** Forma comparável do local: minúsculo, sem acento, sem prefixo de adquirente nem pontuação. */
export function normalizePlace(raw: string): string {
  return categoryKey(raw)
    .replace(ACQUIRER_PREFIX, '')
    .replace(/[^a-z0-9()/ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitInstallment(normalized: string): { base: string; installment: string | null } {
  const match = INSTALLMENT.exec(normalized);
  if (!match) return { base: normalized, installment: null };
  return {
    base: normalized.replace(INSTALLMENT, ' ').replace(/\s+/g, ' ').trim(),
    installment: `${Number(match[1])}/${Number(match[2])}`,
  };
}

/** Compara dois locais de compra de forma tolerante (prefixos, acentos, trecho contido, parcela). */
export function samePlace(a: string, b: string): boolean {
  const left = splitInstallment(normalizePlace(a));
  const right = splitInstallment(normalizePlace(b));
  if (left.installment && right.installment && left.installment !== right.installment) {
    return false;
  }
  if (!left.base || !right.base) return false;
  if (left.base === right.base) return true;
  const [short, long] =
    left.base.length <= right.base.length ? [left.base, right.base] : [right.base, left.base];
  return short.length >= 4 && long.includes(short);
}
