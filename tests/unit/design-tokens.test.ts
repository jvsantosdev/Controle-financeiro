import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');

const TOKENS = ['page', 'side', 'card', 'ink', 'mute', 'line', 'gold', 'pos', 'chip'] as const;
type Token = (typeof TOKENS)[number];

const EXPECTED: Record<'light' | 'dark', Record<Token, string>> = {
  dark: {
    page: '#1d2820', side: '#16201a', card: '#243228', ink: '#ece5d3', mute: '#9aa595',
    line: '#33443a', gold: '#d9a441', pos: '#8fbf8a', chip: '#2c3d31',
  },
  light: {
    page: '#f1ecdf', side: '#e7e0ce', card: '#faf6ea', ink: '#1d2820', mute: '#566052',
    line: '#d9d1bb', gold: '#855608', pos: '#2d6535', chip: '#e6dfca',
  },
};

function block(selector: ':root' | '.dark'): string {
  const start = css.indexOf(`${selector} {`) >= 0 ? css.indexOf(`${selector} {`) : css.indexOf(`${selector}{`);
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

function parseVars(body: string): Partial<Record<Token, string>> {
  const out: Partial<Record<Token, string>> = {};
  for (const m of body.matchAll(/--([a-z]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    if ((TOKENS as readonly string[]).includes(m[1])) out[m[1] as Token] = m[2].toLowerCase();
  }
  return out;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) =>
    v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const themes = { light: parseVars(block(':root')), dark: parseVars(block('.dark')) };

describe('tokens de cor Musgo', () => {
  it('define as 9 variáveis nos dois temas', () => {
    for (const theme of ['light', 'dark'] as const) {
      expect(Object.keys(themes[theme]).sort(), theme).toEqual([...TOKENS].sort());
    }
  });

  it('liga o variant dark do Tailwind à classe .dark', () => {
    expect(css).toContain('@custom-variant dark (&:where(.dark, .dark *));');
  });

  it('usa exatamente a paleta aprovada', () => {
    expect(themes.light).toEqual(EXPECTED.light);
    expect(themes.dark).toEqual(EXPECTED.dark);
  });

  it('mantém contraste AA (>= 4,5) de texto sobre page, card e side nos dois temas', () => {
    for (const theme of ['light', 'dark'] as const) {
      const t = themes[theme] as Record<Token, string>;
      for (const fg of ['ink', 'mute', 'gold', 'pos'] as const) {
        for (const bg of ['page', 'card', 'side'] as const) {
          expect(contrast(t[fg], t[bg]), `${theme}: ${fg} sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
