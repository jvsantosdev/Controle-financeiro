import { describe, expect, it } from 'vitest';
import { buildSteps } from '../../scripts/build-steps.mjs';

const text = (steps: string[][]) => steps.map((s) => s.join(' '));

describe('buildSteps', () => {
  it('sem VERCEL_ENV não migra', () => {
    expect(text(buildSteps({}))).toEqual(['prisma generate', 'next build --webpack']);
  });

  it('em preview não migra', () => {
    expect(text(buildSteps({ VERCEL_ENV: 'preview' }))).not.toContain('prisma migrate deploy');
  });

  it('em produção migra entre generate e next build', () => {
    expect(text(buildSteps({ VERCEL_ENV: 'production' }))).toEqual([
      'prisma generate',
      'prisma migrate deploy',
      'next build --webpack',
    ]);
  });
});
