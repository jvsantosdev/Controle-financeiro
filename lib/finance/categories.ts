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
