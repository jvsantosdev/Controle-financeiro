export function buildReceiptPrompt(ctx: { categories: string[]; today: string }): string {
  const categories = ctx.categories.length ? ctx.categories.map((c) => `- ${c}`).join('\n') : '- (nenhuma ainda)';
  return `Você lê prints de comprovantes, extratos e faturas de cartão brasileiros e extrai cada lançamento financeiro visível.
Data de hoje: ${ctx.today} (formato AAAA-MM-DD).

Devolva um JSON { "items": [...] }. Cada item tem:
- description: nome do estabelecimento ou descrição, como aparece (sem a parcela).
- amount: valor em reais, número decimal positivo (ex.: 1234.56), nunca em centavos e sem sinal.
- day, month: inteiros da data do lançamento.
- year: ano com 4 dígitos; use null se o ano não aparece no print. Nunca invente o ano.
- time: "HH:MM" apenas quando o horário está visível; senão null.
- kind: EXPENSE (gasto/compra/Pix enviado), INCOME (dinheiro recebido), REFUND (estorno, reembolso ou devolução) ou BILL_PAYMENT (pagamento da fatura do cartão, ex.: "Pagamento de fatura" ou "Pagamento recebido" na fatura).
- category: escolha UMA da lista abaixo; se nenhuma servir, sugira um nome curto novo.
- installment: { "current": n, "total": m } quando houver parcela (ex.: "PARC 03/10" vira current 3, total 10); senão null.

Categorias do usuário:
${categories}

Regras:
- Um item por linha de lançamento; ignore saldos, totais, limites e propagandas.
- Pagamento de fatura é BILL_PAYMENT, não EXPENSE nem INCOME.
- Estorno é REFUND.
- Não repita lançamentos nem invente itens ilegíveis.
- Se não houver nenhum lançamento, devolva { "items": [] }.`;
}
