import { describe, expect, it } from 'vitest';
import { sparklinePath } from '@/lib/ui/sparkline';

describe('sparklinePath', () => {
  it('[0,10] em 100x40: começa embaixo à esquerda e termina no topo à direita', () => {
    const r = sparklinePath([0, 10], 100, 40)!;
    expect(r.line).toBe('M0,40 L100,0');
  });

  it('a área fecha pelo canto inferior direito e esquerdo', () => {
    const r = sparklinePath([0, 10], 100, 40)!;
    expect(r.area).toBe('M0,40 L100,0 L100,40 L0,40Z');
  });

  it('série constante desenha linha reta no meio, sem divisão por zero', () => {
    const r = sparklinePath([5, 5, 5], 100, 40)!;
    expect(r.line).toBe('M0,20 L50,20 L100,20');
  });

  it('menos de 2 valores devolve null', () => {
    expect(sparklinePath([1], 100, 40)).toBeNull();
    expect(sparklinePath([], 100, 40)).toBeNull();
  });

  it('valores negativos não geram NaN', () => {
    const r = sparklinePath([-3, -1, -2], 100, 40)!;
    expect(r.line).not.toMatch(/NaN|Infinity/);
    expect(r.area).not.toMatch(/NaN|Infinity/);
  });

  it('ignora valores não finitos em vez de quebrar', () => {
    const r = sparklinePath([1, Number.NaN, 3], 100, 40);
    expect(r === null || !/NaN|Infinity/.test(r.line)).toBe(true);
  });
});
