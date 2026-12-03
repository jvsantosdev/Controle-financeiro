import { isSamePurchase, type PurchaseKey } from '@/lib/finance/duplicates';

/** Mesmo teto das leituras diárias por usuário. */
export const MAX_PRINTS = 20;

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export interface FileLike {
  name: string;
  size: number;
  lastModified: number;
  type: string;
}

const sameFile = (a: FileLike, b: FileLike) =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** Junta novas imagens à lista, deixando de fora repetidas, formatos errados e o que passar do teto. */
export function addFiles<F extends FileLike>(current: F[], incoming: F[]): { files: F[]; notices: string[] } {
  const files = [...current];
  const notices: string[] = [];
  let overflow = 0;
  for (const file of incoming) {
    if (!TYPES.includes(file.type)) notices.push(`${file.name}: só PNG, JPEG ou WEBP.`);
    else if (files.some((f) => sameFile(f, file))) notices.push(`${file.name} já está na lista.`);
    else if (files.length >= MAX_PRINTS) overflow++;
    else files.push(file);
  }
  if (overflow > 0) notices.push(`A lista aceita até ${MAX_PRINTS} imagens: ${overflow} ficou(aram) de fora.`);
  return { files, notices };
}

export class ReadError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/**
 * Lê um item por vez. Falhas ficam isoladas, mas o lote para no limite do dia (429) ou com a IA fora (503),
 * porque o servidor desconta a leitura antes de chamar a IA. `shouldStop` evita enviar o resto se a tela fechou.
 */
export async function readInSequence<T, R>(
  items: T[],
  readOne: (item: T) => Promise<R>,
  hooks: {
    onStart(item: T, index: number): void;
    onDone(item: T, result: R): void;
    onFail(item: T, message: string): void;
    shouldStop?(): boolean;
  },
): Promise<{ stopped: string | null }> {
  for (const [index, item] of items.entries()) {
    if (hooks.shouldStop?.()) break;
    hooks.onStart(item, index);
    try {
      hooks.onDone(item, await readOne(item));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível ler. Tente novamente.';
      hooks.onFail(item, message);
      if (err instanceof ReadError && (err.status === 429 || err.status === 503)) return { stopped: message };
    }
  }
  return { stopped: null };
}

export interface BatchRow extends PurchaseKey {
  /** print de onde a linha veio */
  sourceId: number;
  /** repetido segundo o servidor (já gravado, ou repetido dentro do mesmo print) */
  serverDuplicate: boolean;
  ignored: string | null;
  duplicate: boolean;
  checked: boolean;
}

function evaluate<T extends BatchRow>(row: T, earlier: T[]): T {
  const duplicate =
    row.serverDuplicate || earlier.some((o) => o.sourceId !== row.sourceId && isSamePurchase(row, o));
  return { ...row, duplicate, checked: !row.ignored && !duplicate };
}

/** Acrescenta as linhas de um print, riscando o que já veio de outro. As linhas antigas não mudam. */
export function appendRows<T extends BatchRow>(rows: T[], incoming: T[]): T[] {
  const result = [...rows];
  for (const row of incoming) result.push(evaluate(row, result));
  return result;
}

/** Tira as linhas de um print e reavalia os repetidos; só muda a marcação de quem mudou de situação. */
export function removeSource<T extends BatchRow>(rows: T[], sourceId: number): T[] {
  const result: T[] = [];
  for (const row of rows.filter((r) => r.sourceId !== sourceId)) {
    const next = evaluate(row, result);
    result.push(next.duplicate === row.duplicate ? row : next);
  }
  return result;
}
