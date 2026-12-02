import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const LEGACY = new RegExp(
  '\\b(?:bg|text|border|ring|from|to|via|fill|stroke|divide|outline)-(?:slate|gray|zinc|neutral|stone|blue|indigo|purple|violet|sky|cyan|teal|emerald|green|rose|red|pink|amber|yellow|orange|lime|fuchsia)-\\d|bg-gradient|\\bdark:',
);
const EXCEPTIONS: string[] = [];
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.tsx?$/.test(name) ? [p] : [];
  });
}

describe('cores legadas', () => {
  it('app/ e components/ usam só os tokens Musgo, sem emoji como ícone', () => {
    const hits: string[] = [];
    for (const file of [...walk(join(ROOT, 'app')), ...walk(join(ROOT, 'components'))]) {
      const rel = relative(ROOT, file).replace(/\\/g, '/');
      if (EXCEPTIONS.includes(rel)) continue;
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, i) => {
          if (LEGACY.test(line) || EMOJI.test(line)) hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 100)}`);
        });
    }
    expect(hits, hits.join('\n')).toEqual([]);
  });
});
