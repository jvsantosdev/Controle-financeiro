/** Converte texto de valor em pt-BR ("12,50", "1.234,50", "12.50", "R$ 7") para centavos. Inválido ou <= 0 -> null. */
export function parseMoneyToCents(text: string): number | null {
  let s = text.replace(/R\$/gi, '').replace(/\s/g, '');
  if (!s || /[^\d.,]/.test(s)) return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return Number.isFinite(cents) && cents > 0 && cents <= 2_147_483_647 ? cents : null;
}

export function formatCentsForInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}
