import { afterEach, describe, expect, it } from 'vitest';
import { generateReceiptJson } from '@/lib/ai/gemini';

describe('generateReceiptJson', () => {
  const original = process.env.GEMINI_API_KEY;
  afterEach(() => {
    if (original === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = original;
  });

  it('sem GEMINI_API_KEY rejeita com config, sem chamar o SDK', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(
      generateReceiptJson({ bytes: new Uint8Array([1]), mimeType: 'image/png' }, 'p'),
    ).rejects.toMatchObject({ kind: 'config' });
  });
});
