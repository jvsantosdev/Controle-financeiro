import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseTransactionsCsv } from '@/lib/finance/csv';

const fixture = (name: string) =>
  readFileSync(path.resolve(import.meta.dirname, '../../fixtures', name), 'utf8');

const HEADER = 'Data,Descrição,Valor,Categoria,Tipo,Status';
const noMethods: { id: string; name: string; createdAt: Date }[] = [];

describe('parseTransactionsCsv', () => {
  it('lê o CSV padrão com vírgula, aspas e cabeçalhos PT', () => {
    const { rows, errors } = parseTransactionsCsv(fixture('padrao.csv'), noMethods);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ row: 2, description: 'Almoço', amount: 3550, type: 'EXPENSE', status: 'PAID' });
    expect(rows[2].description).toBe('Mercado, semana');
  });

  it('detecta ";" e remove o BOM (Excel PT-BR), com valores 1.234,56', () => {
    const text = fixture('excel-ptbr.csv');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const { rows, errors } = parseTransactionsCsv(text, noMethods);
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.amount)).toEqual([123456, 250000, 4590]);
    expect(rows[0].description).toBe('Aluguel');
    expect(rows[2].status).toBe('PENDING');
  });

  it('aceita cabeçalhos em inglês', () => {
    const { rows, errors } = parseTransactionsCsv(
      'Date,Description,Amount,Category,Type,Status\n2026-11-01,Lunch,12.00,Food,INCOME,PAID',
      noMethods,
    );
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ description: 'Lunch', amount: 1200, category: 'Food', type: 'INCOME' });
  });

  it('valor negativo vira EXPENSE com valor positivo, mesmo com Tipo = receita', () => {
    const { rows } = parseTransactionsCsv(`${HEADER}\n01/11/2026,Aluguel,-1500.00,Moradia,INCOME,PAID`, noMethods);
    expect(rows[0]).toMatchObject({ amount: 150000, type: 'EXPENSE' });
  });

  it('"débito" no valor ou no tipo vira EXPENSE', () => {
    const { rows } = parseTransactionsCsv(
      `${HEADER}\n01/11/2026,A,"35,50 débito",X,INCOME,PAID\n01/11/2026,B,10.00,X,Débito,PAID`,
      noMethods,
    );
    expect(rows.map((r) => [r.amount, r.type])).toEqual([
      [3550, 'EXPENSE'],
      [1000, 'EXPENSE'],
    ]);
  });

  it('data ilegível vira erro da linha (nunca "hoje")', () => {
    const { rows, errors } = parseTransactionsCsv(fixture('data-invalida.csv'), noMethods);
    expect(rows).toHaveLength(1);
    expect(errors).toEqual([{ row: 3, message: 'Data inválida: "31/02/2026"' }]);

    const other = parseTransactionsCsv(`${HEADER}\nontem,A,10.00,X,EXPENSE,PAID`, noMethods);
    expect(other.errors).toEqual([{ row: 2, message: 'Data inválida: "ontem"' }]);
  });

  it('aceita dd/mm/aaaa e ISO (meio-dia UTC para datas sem hora)', () => {
    const { rows } = parseTransactionsCsv(
      `${HEADER}\n05/11/2026,A,1.00,X,EXPENSE,PAID\n2026-11-05,B,1.00,X,EXPENSE,PAID\n2026-11-05T10:30:00.000Z,C,1.00,X,EXPENSE,PAID`,
      noMethods,
    );
    expect(rows.map((r) => r.date.toISOString())).toEqual([
      '2026-11-05T12:00:00.000Z',
      '2026-11-05T12:00:00.000Z',
      '2026-11-05T10:30:00.000Z',
    ]);
  });

  it('normaliza a categoria (e usa "Outros" quando vazia)', () => {
    const { rows } = parseTransactionsCsv(`${HEADER}\n01/11/2026,A,1.00,  mercado   do mês ,EXPENSE,PAID\n01/11/2026,B,1.00,,EXPENSE,PAID`, noMethods);
    expect(rows.map((r) => r.category)).toEqual(['Mercado do mês', 'Outros']);
  });

  it('valor vazio, zero ou ilegível e descrição vazia viram erro da linha', () => {
    const { rows, errors } = parseTransactionsCsv(
      `${HEADER}\n01/11/2026,A,abc,X,EXPENSE,PAID\n01/11/2026,B,0,X,EXPENSE,PAID\n01/11/2026,,1.00,X,EXPENSE,PAID`,
      noMethods,
    );
    expect(rows).toEqual([]);
    expect(errors).toEqual([
      { row: 2, message: 'Valor inválido: "abc"' },
      { row: 3, message: 'Valor inválido: "0"' },
      { row: 4, message: 'Descrição é obrigatória' },
    ]);
  });

  describe('valores com separador de milhar e decimal', () => {
    const parseValue = (value: string) =>
      parseTransactionsCsv(`Data;Descrição;Valor\n01/11/2026;A;${value}`, noMethods);

    it.each([
      ['R$ 1.000', 100000],
      ['2.500', 250000],
      ['1.234', 123400],
      ['1,234', 123400],
      ['10.999', 1099900],
      ['1.234.567', 123456700],
      ['50.5', 5050],
      ['50,50', 5050],
      ['1.234,56', 123456],
      ['1,234.56', 123456],
      ['-R$ 50,00', 5000],
    ])('"%s" → %i centavos', (value, cents) => {
      const { rows, errors } = parseValue(value);
      expect(errors).toEqual([]);
      expect(rows[0].amount).toBe(cents);
    });

    it('"-R$ 50,00" é EXPENSE', () => {
      expect(parseValue('-R$ 50,00').rows[0].type).toBe('EXPENSE');
    });

    it.each(['10.9999', '1,2345', '1.234,567', '1.23.4', '12.34.567,00'])('"%s" vira erro (sem arredondar)', (value) => {
      const { rows, errors } = parseValue(value);
      expect(rows).toEqual([]);
      expect(errors).toEqual([{ row: 2, message: `Valor inválido: "${value}"` }]);
    });
  });

  it('coluna obrigatória ausente vira erro', () => {
    const { rows, errors } = parseTransactionsCsv('Descrição,Valor\nA,1.00', noMethods);
    expect(rows).toEqual([]);
    expect(errors).toEqual([{ row: 1, message: 'Coluna obrigatória ausente: Data' }]);
  });

  describe('método de pagamento por nome', () => {
    const methods = [
      { id: 'novo', name: 'Nubank', createdAt: new Date('2026-02-01') },
      { id: 'antigo', name: 'NUBANK ', createdAt: new Date('2026-01-01') },
      { id: 'pix', name: 'Pix Itaú', createdAt: new Date('2026-01-01') },
    ];
    const csv = (method: string) =>
      `Data,Descrição,Valor,Categoria,Tipo,Status,MétodoPagamento\n01/11/2026,A,1.00,X,EXPENSE,PAID,${method}`;

    it('casa ignorando caixa e acento', () => {
      const { rows, warnings } = parseTransactionsCsv(csv('pix itau'), methods);
      expect(rows[0].paymentMethodId).toBe('pix');
      expect(warnings).toEqual([]);
    });

    it('nome duplicado → o mais antigo + aviso', () => {
      const { rows, warnings } = parseTransactionsCsv(csv('nubank'), methods);
      expect(rows[0].paymentMethodId).toBe('antigo');
      expect(warnings).toEqual([
        { row: 2, message: 'Há mais de um método de pagamento chamado "nubank"; usado o mais antigo' },
      ]);
    });

    it('sem correspondência → null + aviso (não é erro)', () => {
      const { rows, errors, warnings } = parseTransactionsCsv(csv('Inter'), methods);
      expect(errors).toEqual([]);
      expect(rows[0].paymentMethodId).toBeNull();
      expect(warnings).toEqual([
        { row: 2, message: 'Método de pagamento "Inter" não encontrado; a transação fica sem método' },
      ]);
    });

    it('nunca usa o valor da coluna como id', () => {
      const { rows } = parseTransactionsCsv(csv('pix'), methods);
      expect(rows[0].paymentMethodId).toBeNull();
    });

    it('célula vazia → null sem aviso', () => {
      const { rows, warnings } = parseTransactionsCsv(csv(''), methods);
      expect(rows[0].paymentMethodId).toBeNull();
      expect(warnings).toEqual([]);
    });
  });
});
