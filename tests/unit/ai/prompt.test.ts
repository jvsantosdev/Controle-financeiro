import { describe, expect, it } from 'vitest';
import { buildReceiptPrompt } from '@/lib/ai/prompt';

describe('buildReceiptPrompt', () => {
  const prompt = buildReceiptPrompt({ categories: ['Mercado', 'Transporte'], today: '2026-12-02' });
  it('inclui a data de hoje e cada categoria', () => {
    expect(prompt).toContain('2026-12-02');
    expect(prompt).toContain('Mercado');
    expect(prompt).toContain('Transporte');
  });
  it('traz as regras do spec', () => {
    expect(prompt).toContain('BILL_PAYMENT');
    expect(prompt).toContain('REFUND');
    expect(prompt).toContain('installment');
    expect(prompt).toMatch(/reais/i);
    expect(prompt).toMatch(/year[^]*null/i);
    expect(prompt).toMatch(/time[^]*(vis[ií]vel|aparece)/i);
  });
});
