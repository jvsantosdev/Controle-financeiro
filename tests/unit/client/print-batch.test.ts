import { describe, expect, it, vi } from 'vitest';
import {
  addFiles,
  appendRows,
  readInSequence,
  ReadError,
  removeSource,
  type BatchRow,
} from '@/lib/client/print-batch';

const file = (name: string, over: Partial<{ size: number; lastModified: number; type: string }> = {}) => ({
  name,
  size: 100,
  lastModified: 1,
  type: 'image/png',
  ...over,
});

const row = (sourceId: number, description: string, over: Partial<BatchRow> = {}): BatchRow => ({
  sourceId,
  description,
  amount: 2490,
  date: '2026-11-10',
  time: null,
  ignored: null,
  serverDuplicate: false,
  duplicate: false,
  checked: true,
  ...over,
});

describe('addFiles', () => {
  it('o mesmo arquivo duas vezes entra uma vez, com aviso', () => {
    const r = addFiles([file('a.png')], [file('a.png'), file('b.png')]);
    expect(r.files.map((f) => f.name)).toEqual(['a.png', 'b.png']);
    expect(r.notices.join(' ')).toContain('a.png');
  });

  it('o que não é PNG, JPEG ou WEBP fica fora, com aviso', () => {
    const r = addFiles([], [file('nota.txt', { type: 'text/plain' })]);
    expect(r.files).toEqual([]);
    expect(r.notices.join(' ')).toContain('nota.txt');
  });

  it('a lista para em 20 imagens', () => {
    const current = Array.from({ length: 19 }, (_, i) => file(`${i}.png`));
    const r = addFiles(current, [file('x.png'), file('y.png'), file('z.png')]);
    expect(r.files).toHaveLength(20);
    expect(r.notices.join(' ')).toContain('20');
  });
});

describe('readInSequence', () => {
  const hooks = () => ({ onStart: vi.fn(), onDone: vi.fn(), onFail: vi.fn() });

  it('uma falha não derruba as outras, e lê uma por vez', async () => {
    let running = 0;
    let max = 0;
    const h = hooks();
    const result = await readInSequence(
      [1, 2, 3],
      async (n) => {
        max = Math.max(max, ++running);
        await new Promise((r) => setTimeout(r, 5));
        running--;
        if (n === 2) throw new ReadError('Não encontrei nenhum gasto', 422);
        return n * 10;
      },
      h,
    );
    expect(h.onDone.mock.calls).toEqual([
      [1, 10],
      [3, 30],
    ]);
    expect(h.onFail.mock.calls).toEqual([[2, 'Não encontrei nenhum gasto']]);
    expect(result.stopped).toBeNull();
    expect(max).toBe(1);
  });

  it('limite do dia (429) para o lote sem novas requisições', async () => {
    const message = 'Você já leu 20 prints hoje. Tente amanhã.';
    const readOne = vi.fn(async (n: number) => {
      if (n === 2) throw new ReadError(message, 429);
      return n;
    });
    const h = hooks();
    const result = await readInSequence([1, 2, 3], readOne, h);
    expect(readOne).toHaveBeenCalledTimes(2);
    expect(h.onDone).toHaveBeenCalledTimes(1);
    expect(result.stopped).toBe(message);
  });

  it('serviço de IA fora (503) para o lote', async () => {
    const readOne = vi.fn(async () => {
      throw new ReadError('A leitura de prints está indisponível no momento.', 503);
    });
    const result = await readInSequence([1, 2, 3], readOne, hooks());
    expect(readOne).toHaveBeenCalledTimes(1);
    expect(result.stopped).toContain('indisponível');
  });

  it('tela fechada no meio: não envia as imagens que faltam', async () => {
    let open = true;
    const readOne = vi.fn(async () => {
      open = false;
    });
    await readInSequence([1, 2, 3], readOne, { ...hooks(), shouldStop: () => !open });
    expect(readOne).toHaveBeenCalledTimes(1);
  });
});

describe('linhas do lote', () => {
  it('o mesmo gasto vindo de outro print entra riscado, sem mexer nas linhas já editadas', () => {
    const edited = row(1, 'Mercado Boa Vista (editado)', { checked: true });
    const rows = appendRows([row(1, 'Padaria'), edited], [row(2, 'Padaria')]);
    expect(rows[1]).toEqual(edited);
    expect(rows[2]).toMatchObject({ duplicate: true, checked: false });
  });

  it('dois itens iguais do mesmo print seguem o que o servidor disse', () => {
    const rows = appendRows([], [row(1, 'Padaria'), row(1, 'Padaria')]);
    expect(rows.map((r) => r.duplicate)).toEqual([false, false]);
  });

  it('item ignorado nunca vem marcado', () => {
    const rows = appendRows([], [row(1, 'Pagamento de fatura', { ignored: 'BILL_PAYMENT' })]);
    expect(rows[0].checked).toBe(false);
  });

  it('remover o print do original devolve a cópia; repetido já gravado continua riscado', () => {
    const rows = appendRows(
      appendRows([], [row(1, 'Padaria'), row(1, 'Farmácia', { amount: 900 })]),
      [row(2, 'Padaria'), row(2, 'Farmácia', { amount: 900, serverDuplicate: true })],
    );
    const left = removeSource(rows, 1);
    expect(left).toHaveLength(2);
    expect(left[0]).toMatchObject({ duplicate: false, checked: true });
    expect(left[1]).toMatchObject({ duplicate: true, checked: false });
  });
});
