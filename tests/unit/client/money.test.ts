import { describe, it, expect } from 'vitest';
import { parseMoneyToCents } from '@/lib/client/money';

describe('parseMoneyToCents', () => {
  it.each([
    ['12,50', 1250],
    ['1.234,50', 123450],
    ['12.50', 1250],
    ['R$ 7', 700],
    ['1.234', 123400],
  ])('%s -> %i', (input, expected) => expect(parseMoneyToCents(input)).toBe(expected));

  it.each(['0', 'abc', '-3', '', '0,00'])('%j -> null', (input) =>
    expect(parseMoneyToCents(input)).toBeNull()
  );

  it('acima do limite Int4 em centavos -> null', () => {
    expect(parseMoneyToCents('21474836,47')).toBe(2147483647);
    expect(parseMoneyToCents('21474836,48')).toBeNull();
  });
});
