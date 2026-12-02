import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Função comum (não vi.fn): o vitest 5 marca como falha um vi.fn que lança, mesmo com o erro tratado.
const state = vi.hoisted(() => ({
  impl: async (_image: unknown, _prompt: string): Promise<string> => '',
  calls: [] as Array<[unknown, string]>,
}));
vi.mock('@/lib/ai/gemini', () => ({
  generateReceiptJson: (image: unknown, prompt: string) => {
    state.calls.push([image, prompt]);
    return state.impl(image, prompt);
  },
}));

import { AiUnavailableError, readReceiptImage } from '@/lib/ai';

const image = { bytes: new Uint8Array([1, 2, 3]), mimeType: 'image/png' as const };
const ctx = { categories: ['Mercado'], today: '2026-12-02' };

describe('readReceiptImage', () => {
  beforeEach(() => {
    state.calls.length = 0;
  });

  it('devolve o array items e envia prompt com o contexto', async () => {
    state.impl = async () => '{"items":[{"description":"X","amount":1.5}]}';
    const items = await readReceiptImage(image, ctx);
    expect(items).toEqual([{ description: 'X', amount: 1.5 }]);
    expect(state.calls[0][0]).toBe(image);
    expect(state.calls[0][1]).toContain('Mercado');
  });

  it.each(['não é json', '{"foo":[]}', '{"items":"x"}', 'null'])('texto inválido %s é unreadable', async (text) => {
    state.impl = async () => text;
    await expect(readReceiptImage(image, ctx)).rejects.toMatchObject({ kind: 'unreadable' });
  });

  it('propaga erro do gemini já mapeado', async () => {
    state.impl = async () => {
      throw new AiUnavailableError('quota');
    };
    const caught = await readReceiptImage(image, ctx).catch((e: unknown) => e);
    expect(caught).toBeInstanceOf(AiUnavailableError);
    expect((caught as AiUnavailableError).kind).toBe('quota');
  });

  it('mapeia erro cru do SDK e registra o erro original', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      state.impl = async () => {
        throw Object.assign(new Error('rate'), { status: 429 });
      };
      await expect(readReceiptImage(image, ctx)).rejects.toMatchObject({ kind: 'quota' });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][1]).toMatchObject({ kind: 'quota', status: 429, name: 'Error', message: 'rate' });
    } finally {
      spy.mockRestore();
    }
  });
});
