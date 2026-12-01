import { parse } from 'papaparse';
import { categoryKey, normalizeCategory } from '@/lib/finance/categories';

/** Uma linha do CSV pronta para gravar (valor em centavos, sempre positivo). */
export interface ImportRow {
  /** Número da linha no arquivo (o cabeçalho é a linha 1). */
  row: number;
  description: string;
  amount: number;
  date: Date;
  category: string;
  type: 'INCOME' | 'EXPENSE';
  status: 'PAID' | 'PENDING';
  paymentMethodId: string | null;
}

export interface RowMessage {
  row: number;
  message: string;
}

export interface CsvParseResult {
  rows: ImportRow[];
  errors: RowMessage[];
  warnings: RowMessage[];
}

type Field = 'date' | 'description' | 'amount' | 'category' | 'type' | 'status' | 'paymentMethod';

/** Cabeçalhos aceitos, já na forma de `headerKey` (sem acento, caixa, espaço, `_` ou `-`). */
const HEADER_ALIASES: Record<string, Field> = {
  data: 'date',
  date: 'date',
  descricao: 'description',
  description: 'description',
  valor: 'amount',
  amount: 'amount',
  categoria: 'category',
  category: 'category',
  tipo: 'type',
  type: 'type',
  status: 'status',
  metodopagamento: 'paymentMethod',
  metododepagamento: 'paymentMethod',
  paymentmethod: 'paymentMethod',
};

const REQUIRED: { field: Field; label: string }[] = [
  { field: 'date', label: 'Data' },
  { field: 'description', label: 'Descrição' },
  { field: 'amount', label: 'Valor' },
];

const headerKey = (h: string) => categoryKey(h).replace(/[\s_-]/g, '');

/** `;` quando a primeira linha tem mais `;` do que `,` (Excel PT-BR); senão `,`. */
function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const count = (ch: string) => firstLine.split(ch).length - 1;
  return count(';') > count(',') ? ';' : ',';
}

/** Valor em centavos com sinal; aceita "1.234,56", "-35.50", "R$ 10,00", "35,50 débito". */
function parseAmount(raw: string): { cents: number; isDebit: boolean } | null {
  const lower = raw.toLowerCase();
  const isDebit = lower.includes('débito') || lower.includes('debito') || lower.includes('debit');
  const negative = raw.includes('-');
  const numeric = raw.replace(/[^\d.,]/g, '');
  const split = splitAmount(numeric);
  if (!split) return null;
  // Só strings e inteiros: nada de arredondamento por ponto flutuante.
  const cents = Number(split.integer) * 100 + Number(split.fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return { cents: negative ? -cents : cents, isDebit };
}

/** "1.234.567" com separador de milhar `sep` → "1234567"; `null` se os grupos não forem de 3 dígitos. */
function stripThousands(integer: string, sep: string): string | null {
  const groups = integer.split(sep);
  const valid = /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((g) => /^\d{3}$/.test(g));
  return valid ? groups.join('') : null;
}

/**
 * Separa parte inteira e centavos (0–2 dígitos). Regras:
 * - com `.` e `,`: o último é o decimal, o outro é de milhar;
 * - só um separador, uma vez: seguido de exatamente 3 dígitos é milhar ("1.000"), de 1–2 é decimal ("50,5");
 * - o mesmo separador repetido é milhar ("1.234.567");
 * - 3+ casas decimais que não são grupo de milhar → `null` (nunca arredonda).
 */
function splitAmount(numeric: string): { integer: string; fraction: string } | null {
  if (!/\d/.test(numeric)) return null;
  const lastComma = numeric.lastIndexOf(',');
  const lastDot = numeric.lastIndexOf('.');

  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSep = lastComma > lastDot ? ',' : '.';
    const thousandsSep = decimalSep === ',' ? '.' : ',';
    const [integerRaw, fraction, ...rest] = numeric.split(decimalSep);
    if (rest.length > 0 || !/^\d{1,2}$/.test(fraction)) return null;
    const integer = stripThousands(integerRaw, thousandsSep);
    return integer === null ? null : { integer, fraction };
  }

  const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : null;
  if (!sep) return /^\d+$/.test(numeric) ? { integer: numeric, fraction: '' } : null;

  const parts = numeric.split(sep);
  if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) {
    return { integer: parts[0], fraction: parts[1] };
  }
  const integer = stripThousands(numeric, sep);
  return integer === null ? null : { integer, fraction: '' };
}

/** Data em dd/mm/aaaa ou ISO; datas sem hora ficam ao meio-dia UTC (o mesmo dia em qualquer fuso do Brasil). */
function parseDate(raw: string): Date | null {
  let year: number, month: number, day: number;
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (br) {
    [day, month, year] = [Number(br[1]), Number(br[2]), Number(br[3])];
  } else if (isoDay) {
    [year, month, day] = [Number(isoDay[1]), Number(isoDay[2]), Number(isoDay[3])];
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  } else {
    return null;
  }
  const d = new Date(Date.UTC(year, month - 1, day, 12));
  // Rejeita datas que o Date "conserta" (31/02 → 03/03).
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d;
}

/** Tipo pela coluna "Tipo"; `undefined` quando vazia, `null` quando irreconhecível. */
function parseType(raw: string): 'INCOME' | 'EXPENSE' | undefined | null {
  if (!raw) return undefined;
  const key = categoryKey(raw);
  if (['income', 'receita', 'entrada', 'credito', 'credit', '+'].includes(key)) return 'INCOME';
  if (['expense', 'despesa', 'saida', 'debito', 'debit', '-'].includes(key)) return 'EXPENSE';
  return null;
}

/** Status pela coluna "Status"; vazio é pago, `null` quando irreconhecível. */
function parseStatus(raw: string): 'PAID' | 'PENDING' | null {
  if (!raw) return 'PAID';
  const key = categoryKey(raw);
  if (['paid', 'pago', 'liquidado'].includes(key)) return 'PAID';
  if (['pending', 'pendente', 'em aberto', 'aberto'].includes(key)) return 'PENDING';
  return null;
}

/**
 * Lê um CSV de transações. Regras:
 * - separador `,` ou `;` (detectado no cabeçalho), BOM ignorado, cabeçalhos PT/EN;
 * - valor negativo ou "débito" → EXPENSE com valor positivo (vence a coluna "Tipo");
 * - data ilegível → erro da linha (nunca "hoje");
 * - método de pagamento casado pelo NOME entre `methods` (do próprio usuário), ignorando
 *   caixa e acento; duplicado → o mais antigo + aviso; sem correspondência → null + aviso.
 */
export function parseTransactionsCsv(
  text: string,
  methods: { id: string; name: string; createdAt: Date }[],
): CsvParseResult {
  const rows: ImportRow[] = [];
  const errors: RowMessage[] = [];
  const warnings: RowMessage[] = [];

  const clean = text.replace(/^﻿/, '');
  const result = parse<Record<string, string>>(clean, {
    header: true,
    delimiter: detectDelimiter(clean),
    skipEmptyLines: true,
    transform: (value) => value.trim(),
  });

  // Coluna do arquivo → campo conhecido.
  const columnOf = new Map<Field, string>();
  for (const header of result.meta.fields ?? []) {
    const field = HEADER_ALIASES[headerKey(header)];
    if (field && !columnOf.has(field)) columnOf.set(field, header);
  }
  const missing = REQUIRED.filter((r) => !columnOf.has(r.field));
  if (missing.length > 0) {
    for (const r of missing) errors.push({ row: 1, message: `Coluna obrigatória ausente: ${r.label}` });
    return { rows, errors, warnings };
  }

  const methodsByKey = new Map<string, typeof methods>();
  for (const m of [...methods].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())) {
    const key = categoryKey(m.name);
    methodsByKey.set(key, [...(methodsByKey.get(key) ?? []), m]);
  }

  const structuralErrors = new Map<number, string>();
  for (const e of result.errors) {
    if (e.row !== undefined && !structuralErrors.has(e.row)) {
      structuralErrors.set(e.row, `Linha mal formada: ${e.message}`);
    }
  }

  result.data.forEach((raw, index) => {
    const row = index + 2;
    const get = (field: Field) => {
      const column = columnOf.get(field);
      return column ? (raw[column] ?? '') : '';
    };
    const rowErrors: string[] = [];

    const structural = structuralErrors.get(index);
    if (structural) rowErrors.push(structural);

    const description = get('description');
    if (!description) rowErrors.push('Descrição é obrigatória');

    const amountRaw = get('amount');
    const amount = parseAmount(amountRaw);
    if (!amount || amount.cents === 0) rowErrors.push(`Valor inválido: "${amountRaw}"`);

    const dateRaw = get('date');
    const date = parseDate(dateRaw);
    if (!date) rowErrors.push(`Data inválida: "${dateRaw}"`);

    const typeRaw = get('type');
    const columnType = parseType(typeRaw);
    if (columnType === null) rowErrors.push(`Tipo inválido: "${typeRaw}"`);

    const statusRaw = get('status');
    const status = parseStatus(statusRaw);
    if (!status) rowErrors.push(`Status inválido: "${statusRaw}"`);

    if (rowErrors.length > 0 || !amount || !date || !status || columnType === null) {
      for (const message of rowErrors) errors.push({ row, message });
      return;
    }

    const isExpense = amount.cents < 0 || amount.isDebit;
    const type = isExpense ? 'EXPENSE' : (columnType ?? 'INCOME');

    let paymentMethodId: string | null = null;
    const methodName = get('paymentMethod');
    if (methodName) {
      const matches = methodsByKey.get(categoryKey(methodName)) ?? [];
      if (matches.length === 0) {
        warnings.push({ row, message: `Método de pagamento "${methodName}" não encontrado; a transação fica sem método` });
      } else {
        paymentMethodId = matches[0].id;
        if (matches.length > 1) {
          warnings.push({ row, message: `Há mais de um método de pagamento chamado "${methodName}"; usado o mais antigo` });
        }
      }
    }

    rows.push({
      row,
      description,
      amount: Math.abs(amount.cents),
      date,
      category: normalizeCategory(get('category')) || 'Outros',
      type,
      status,
      paymentMethodId,
    });
  });

  return { rows, errors, warnings };
}
