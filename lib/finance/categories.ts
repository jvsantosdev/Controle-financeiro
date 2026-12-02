/** Forma de gravar uma categoria: sem espaços sobrando e com a primeira letra maiúscula. */
export function normalizeCategory(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/** Chave para agrupar categorias: sem acento, minúscula e sem espaços sobrando. */
export function categoryKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Lista de categorias sem duplicata (por `categoryKey`), primeira grafia mantida, em ordem alfabética pt-BR. */
export function collectCategories(names: string[]): string[] {
  const seen = new Map<string, string>();
  for (const name of names) {
    const clean = normalizeCategory(name);
    if (!clean) continue;
    const key = categoryKey(clean);
    if (!seen.has(key)) seen.set(key, clean);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
