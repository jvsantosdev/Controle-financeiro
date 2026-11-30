import { describe, expect, it } from 'vitest';
import { assertTestDatabase } from '../guard';

describe('assertTestDatabase', () => {
  it('aceita um banco terminado em _test', () => {
    expect(() =>
      assertTestDatabase('postgresql://u:p@localhost:5433/finflow_test?schema=public'),
    ).not.toThrow();
  });

  it('recusa banco de desenvolvimento', () => {
    expect(() =>
      assertTestDatabase('postgresql://u:p@localhost:5433/finflow_dev?schema=public'),
    ).toThrow(/_test/);
  });

  it('recusa host do Neon', () => {
    expect(() =>
      assertTestDatabase('postgresql://u:p@ep-x.neon.tech/neondb?sslmode=require'),
    ).toThrow(/_test/);
  });

  it('recusa URL ausente ou inválida', () => {
    expect(() => assertTestDatabase(undefined)).toThrow();
    expect(() => assertTestDatabase('not a url')).toThrow();
  });
});
