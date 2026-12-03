import { categoryKey } from '@/lib/finance/categories';

export type CategoryIconKey = 'cart' | 'bus' | 'pill' | 'home' | 'fun' | 'food' | 'other';

const RULES: [CategoryIconKey, string[]][] = [
  ['cart', ['mercado', 'supermercado', 'compras']],
  ['bus', ['transporte', 'uber', 'combustivel', 'gasolina', 'onibus']],
  ['pill', ['saude', 'farmacia', 'medic']],
  ['home', ['moradia', 'aluguel', 'casa', 'condominio']],
  ['fun', ['lazer', 'streaming', 'cinema', 'viagem']],
  ['food', ['restaurante', 'alimentacao', 'lanche', 'ifood']],
];

/** Ícone de uma categoria pelo nome (sem acento/caixa); o que não casar usa 'other'. */
export function categoryIconKey(category: string): CategoryIconKey {
  const key = categoryKey(category ?? '');
  if (!key) return 'other';
  for (const [icon, words] of RULES) {
    if (words.some((w) => key.includes(w))) return icon;
  }
  return 'other';
}
