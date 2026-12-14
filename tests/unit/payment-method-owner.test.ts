import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { paymentMethodSchema } from '@/lib/validation';

const base = { type: 'CREDIT_CARD', name: 'Nubank' } as const;

it('aceita owner PERSONAL e BUSINESS', () => {
  expect(paymentMethodSchema.parse({ ...base, owner: 'PERSONAL' }).owner).toBe('PERSONAL');
  expect(paymentMethodSchema.parse({ ...base, owner: 'BUSINESS' }).owner).toBe('BUSINESS');
});

it('rejeita owner desconhecido', () => {
  expect(() => paymentMethodSchema.parse({ ...base, owner: 'OUTRO' })).toThrow();
});

it('não guarda mais os últimos 4 dígitos', () => {
  const out = paymentMethodSchema.parse({ ...base, lastFourDigits: '4821' }) as Record<string, unknown>;
  expect(out.lastFourDigits).toBeUndefined();
});

it('tela de cartões pede pessoal/corporativo e não pede dígitos', () => {
  const src = readFileSync(join(__dirname, '..', '..', 'app', 'cards', 'page.tsx'), 'utf8');
  expect(src).toContain('Pessoal');
  expect(src).toContain('Corporativo');
  expect(src).not.toMatch(/lastFourDigits|Últimos 4/);
});
