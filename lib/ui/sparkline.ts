const fmt = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Caminhos SVG (linha e área) de uma série, normalizada entre o mínimo e o máximo.
 * `null` com menos de 2 valores finitos. Série constante vira linha reta no meio.
 */
export function sparklinePath(
  values: number[],
  width: number,
  height: number,
): { line: string; area: string } | null {
  const v = values.filter((n) => Number.isFinite(n));
  if (v.length < 2) return null;
  const min = Math.min(...v);
  const max = Math.max(...v);
  const range = max - min;
  const pts = v.map((n, i) => {
    const x = (i / (v.length - 1)) * width;
    const y = range === 0 ? height / 2 : height - ((n - min) / range) * height;
    return `${fmt(x)},${fmt(y)}`;
  });
  const line = `M${pts.join(' L')}`;
  return { line, area: `${line} L${fmt(width)},${fmt(height)} L0,${fmt(height)}Z` };
}
