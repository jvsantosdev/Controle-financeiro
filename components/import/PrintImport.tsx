'use client';

import { useEffect, useRef, useState } from 'react';
import { categoryKey } from '@/lib/finance/categories';
import { formatCurrency, formatDatePtBR } from '@/lib/validation';
import { resizeImageForUpload } from '@/lib/client/resize-image';
import { parseMoneyToCents, formatCentsForInput } from '@/lib/client/money';
import Icon from '@/components/ui/Icon';
import { addFiles, appendRows, MAX_PRINTS, ReadError, readInSequence, removeSource, type BatchRow } from '@/lib/client/print-batch';

interface PrintItem {
  description: string;
  amount: number;
  date: string;
  time: string | null;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  isNewCategory: boolean;
  ignored: 'BILL_PAYMENT' | null;
  duplicate: boolean;
}

type Row = PrintItem &
  BatchRow & {
    id: number;
    amountText: string;
    status: 'PAID' | 'PENDING';
  };

interface QueuedPrint {
  id: number;
  file: File;
  url: string;
  status: 'pending' | 'reading' | 'done' | 'failed';
  message?: string;
}

const MAX_IMPORT = 200;

const STATUS_LABEL = { pending: 'Aguardando leitura', reading: 'Lendo...', done: 'Lido', failed: 'Falhou' } as const;

interface PaymentMethodOption {
  id: string;
  name: string;
  lastFourDigits?: string | null;
}

async function readJson(response: Response): Promise<any> {
  return response.json().catch(() => null);
}

function httpMessage(status: number): string {
  if (status === 413) return 'A imagem é grande demais.';
  if (status === 504) return 'A leitura demorou demais. Tente de novo.';
  return 'Não foi possível concluir. Tente novamente.';
}

const errMsg = (err: unknown) => (err instanceof Error ? err.message : 'Não foi possível concluir. Tente novamente.');

const selectMin = ' min-w-[96px]';
const inputClass =
  'w-full px-2.5 py-1.5 rounded-lg border border-line bg-card text-xs text-ink focus:outline-none focus:ring-2 focus:ring-gold/40';

export default function PrintImport() {
  const [queue, setQueue] = useState<QueuedPrint[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [warnings, setWarnings] = useState<{ sourceId: number; text: string }[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  const queueRef = useRef<QueuedPrint[]>([]);
  const reading = progress !== null;

  queueRef.current = queue;
  const mounted = useRef(true);
  const busy = reading || confirming;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueRef.current.forEach((q) => URL.revokeObjectURL(q.url));
    };
  }, []);

  useEffect(() => {
    fetch('/api/payment-methods')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setPaymentMethods(data);
      })
      .catch(() => {});
  }, []);

  const handleFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const { files, notices } = addFiles(
      queue.map((q) => q.file),
      Array.from(list),
    );
    const added = files.slice(queue.length).map(
      (file): QueuedPrint => ({ id: nextId.current++, file, url: URL.createObjectURL(file), status: 'pending' }),
    );
    setQueue([...queue, ...added]);
    setError(notices.length ? notices.join(' ') : null);
    setSuccess(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePrint = (print: QueuedPrint) => {
    URL.revokeObjectURL(print.url);
    setQueue((prev) => prev.filter((q) => q.id !== print.id));
    setWarnings((prev) => prev.filter((w) => w.sourceId !== print.id));
    setRows((prev) => {
      if (!prev) return prev;
      const left = removeSource(prev, print.id);
      return left.length ? left : null;
    });
  };

  const patchPrint = (id: number, patch: Partial<QueuedPrint>) =>
    setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  const toRead = queue.filter((q) => q.status === 'pending' || q.status === 'failed');

  const readPrint = async (print: QueuedPrint): Promise<any> => {
    const formData = new FormData();
    formData.append('file', await resizeImageForUpload(print.file));
    const response = await fetch('/api/import/print', { method: 'POST', body: formData });
    const data = await readJson(response);
    if (!response.ok || !data) throw new ReadError(data?.error || httpMessage(response.status), response.status);
    return data;
  };

  const handleRead = async () => {
    if (toRead.length === 0) return;
    setError(null);
    setSuccess(null);
    setProgress({ current: 1, total: toRead.length });
    try {
      const { stopped } = await readInSequence(toRead, readPrint, {
        shouldStop: () => !mounted.current,
        onStart: (print, index) => {
          setProgress({ current: index + 1, total: toRead.length });
          patchPrint(print.id, { status: 'reading', message: undefined });
        },
        onDone: (print, data) => {
          const incoming: Row[] = ((data.items ?? []) as PrintItem[]).map((item) => ({
            ...item,
            id: nextId.current++,
            sourceId: print.id,
            serverDuplicate: item.duplicate,
            amountText: formatCentsForInput(item.amount),
            checked: false,
            status: 'PAID',
          }));
          setRows((prev) => appendRows(prev ?? [], incoming));
          setWarnings((prev) => [
            ...prev,
            ...((data.warnings ?? []) as string[]).map((w) => ({ sourceId: print.id, text: `${print.file.name}: ${w}` })),
          ]);
          setCategories((prev) => [...new Set([...prev, ...((data.categories ?? []) as string[])])]);
          if (typeof data.remainingToday === 'number') setRemainingToday(data.remainingToday);
          patchPrint(print.id, { status: 'done' });
        },
        onFail: (print, message) => patchPrint(print.id, { status: 'failed', message }),
      });
      if (stopped) setError(stopped);
    } finally {
      setProgress(null);
    }
  };

  const updateRow = (id: number, patch: Partial<Row>) =>
    setRows((prev) => prev && prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const setAllStatus = (status: 'PAID' | 'PENDING') =>
    setRows((prev) => prev && prev.map((r) => ({ ...r, status })));

  const rowInvalid = (r: Row) => parseMoneyToCents(r.amountText) === null || !/^\d{4}-\d{2}-\d{2}$/.test(r.date);
  const selected = rows?.filter((r) => r.checked && !r.ignored) ?? [];
  const hasInvalid = selected.some(rowInvalid);
  const tooMany = selected.length > MAX_IMPORT;

  const handleConfirm = async () => {
    if (selected.length === 0 || tooMany) return;
    try {
      setConfirming(true);
      setError(null);
      const response = await fetch('/api/import/print/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selected.map((r) => ({
            description: r.description,
            amount: parseMoneyToCents(r.amountText),
            date: r.date,
            time: r.time,
            type: r.type,
            category: r.category,
            status: r.status,
            paymentMethodId: paymentMethodId || null,
            ...(r.duplicate ? { force: true } : {}),
          })),
        }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data?.error || httpMessage(response.status));
      if (!data) throw new Error(httpMessage(response.status));

      setSuccess(
        `Importação concluída! ${data.importedCount} lançamento(s) adicionado(s), ${data.skippedDuplicates ?? 0} repetido(s) pulado(s).`
      );
      queue.forEach((q) => URL.revokeObjectURL(q.url));
      setQueue([]);
      setRows(null);
      setWarnings([]);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="p-4 mb-6 bg-chip border border-line text-gold rounded-[14px] text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-gold font-bold ml-4" aria-label="Fechar"><Icon name="close" className="h-4 w-4" /></button>
        </div>
      )}

      {success && (
        <div className="p-4 mb-6 bg-chip border border-line text-pos rounded-[14px] text-sm flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="text-pos font-bold ml-4" aria-label="Fechar"><Icon name="close" className="h-4 w-4" /></button>
        </div>
      )}

      <div className="bg-card rounded-[14px] border border-line/80 p-6 sm:p-8 mb-8 shadow-xs">
        <div className="p-3.5 mb-5 rounded-xl bg-chip/60 border border-line/60 text-xs text-gold">
          Enquanto usamos a camada gratuita do Google Gemini, o Google pode usar o conteúdo do print para melhorar os produtos dele. Não envie prints com dados que você não quer compartilhar.
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!busy) handleFiles(e.dataTransfer.files);
          }}
          onClick={() => !busy && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-[14px] p-8 text-center cursor-pointer transition-all ${
            isDragging ? 'border-pos bg-chip/50' : 'border-line bg-page/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => handleFiles(e.target.files)}
            disabled={busy}
            className="hidden"
            data-testid="print-file-input"
          />
          <div className="w-12 h-12 mx-auto mb-3 rounded-[14px] bg-chip text-pos flex items-center justify-center">
            <Icon name="upload" className="h-6 w-6" />
          </div>
          <p className="font-semibold text-ink text-sm sm:text-base">
            {queue.length ? 'Adicionar mais prints' : 'Arraste os prints ou clique para selecionar'}
          </p>
          <p className="text-xs text-mute mt-1">PNG, JPEG ou WEBP, até {MAX_PRINTS} imagens</p>
        </div>

        {queue.length > 0 && (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-5">
            {queue.map((print) => (
              <li key={print.id} className="relative min-w-0 rounded-xl border border-line bg-page/40 p-2">
                <button
                  type="button"
                  onClick={() => removePrint(print)}
                  disabled={busy}
                  aria-label={`Remover ${print.file.name}`}
                  title="Remover"
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-ink text-page flex items-center justify-center disabled:opacity-40"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
                <a href={print.url} target="_blank" rel="noreferrer" title="Ver imagem">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={print.url} alt={`Miniatura de ${print.file.name}`} className="h-32 w-full object-contain rounded-lg" />
                </a>
                <p className="mt-2 text-xs font-semibold text-ink truncate" title={print.file.name}>
                  {print.file.name}
                </p>
                <p className={`text-[11px] break-words ${print.status === 'failed' ? 'text-gold' : print.status === 'done' ? 'text-pos' : 'text-mute'}`}>
                  {print.status === 'failed' ? print.message : STATUS_LABEL[print.status]}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button
            onClick={handleRead}
            disabled={toRead.length === 0 || reading || confirming}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-ink text-page hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {progress
              ? `Lendo ${progress.current} de ${progress.total}...`
              : toRead.length > 1
              ? `Ler ${toRead.length} prints`
              : 'Ler print'}
          </button>
          {remainingToday !== null && (
            <span className="text-xs text-mute">
              {remainingToday} leitura(s) restante(s) hoje
            </span>
          )}
          {toRead.length > 0 && !reading && (
            <span className="text-xs text-mute">Cada imagem gasta 1 leitura.</span>
          )}
        </div>
      </div>

      {rows && (
        <div className="space-y-6">
          {warnings.length > 0 && (
            <div className="bg-card rounded-[14px] border border-line p-6 shadow-xs">
              <h3 className="font-bold text-base text-gold mb-3">
                Avisos ({warnings.length})
              </h3>
              <div className="space-y-2">
                {warnings.map((w, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-chip/50 border border-line/60 text-xs font-semibold text-gold">
                    {w.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-card rounded-[14px] border border-line/80 overflow-hidden shadow-xs">
            <div className="p-5 sm:p-6 border-b border-line flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-ink">Confira antes de gravar</h3>
                <p className="text-xs text-mute mt-0.5">
                  {rows.length === 0 ? 'Nenhum lançamento encontrado.' : `${rows.length} linha(s) lida(s). Edite o que precisar.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-mute">
                  Status de todas
                  <select
                    aria-label="Status de todas as linhas"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) setAllStatus(e.target.value as 'PAID' | 'PENDING');
                      e.target.value = '';
                    }}
                    className={inputClass + ' !w-auto'}
                  >
                    <option value="">Escolher...</option>
                    <option value="PAID">Pago</option>
                    <option value="PENDING">Pendente</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-mute">
                  Método de pagamento
                  <select
                    aria-label="Método de pagamento de todas as linhas"
                    value={paymentMethodId}
                    onChange={(e) => setPaymentMethodId(e.target.value)}
                    className={inputClass + ' !w-auto'}
                  >
                    <option value="">Nenhum</option>
                    {paymentMethods.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name}
                        {pm.lastFourDigits ? ` •••• ${pm.lastFourDigits}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <datalist id="print-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-page text-xs font-semibold uppercase tracking-wider text-mute border-b border-line">
                  <tr>
                    <th className="py-3.5 px-4 w-10"><span className="sr-only">Incluir</span></th>
                    <th className="py-3.5 px-4">Data</th>
                    <th className="py-3.5 px-4">Descrição</th>
                    <th className="py-3.5 px-4">Categoria</th>
                    <th className="py-3.5 px-4">Tipo</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink">
                  {rows.map((row) => {
                    const ignored = !!row.ignored;
                    const struck = row.duplicate && !row.checked;
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          ignored
                            ? 'bg-page text-mute '
                            : 'hover:bg-page/60 '
                        }`}
                      >
                        <td className="py-3 px-4">
                          {!ignored && (
                            <input
                              type="checkbox"
                              checked={row.checked}
                              onChange={(e) => updateRow(row.id, { checked: e.target.checked })}
                              aria-label={`Importar ${row.description}`}
                              className="w-4 h-4 accent-[var(--pos)]"
                            />
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {ignored ? (
                            <span className="font-medium">{formatDatePtBR(row.date)}{row.time && <span className="text-xs ml-1">{row.time}</span>}</span>
                          ) : (
                            <div className={`flex flex-col gap-1 ${struck ? 'opacity-60' : ''}`}>
                              <input type="date" required value={row.date} onChange={(e) => updateRow(row.id, { date: e.target.value })} aria-label="Data" className={inputClass + selectMin} />
                              <input type="time" value={row.time ?? ''} onChange={(e) => updateRow(row.id, { time: e.target.value || null })} aria-label="Horário (opcional)" className={inputClass + selectMin} />
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          {ignored ? (
                            <div>
                              <span className="font-medium">{row.description}</span>
                              <span className="block text-xs">ignorado: pagamento de fatura</span>
                            </div>
                          ) : (
                            <div>
                              <input
                                value={row.description}
                                onChange={(e) => updateRow(row.id, { description: e.target.value })}
                                aria-label="Descrição"
                                className={`${inputClass} ${struck ? 'line-through opacity-60' : ''}`}
                              />
                              {row.duplicate && (
                                <span className="inline-block mt-1 text-xs font-medium text-gold">
                                  {row.serverDuplicate ? 'já lançado' : 'repetido em outro print'}{row.checked ? ' (será lançado mesmo assim)' : ''}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[170px]">
                          {ignored ? (
                            <span className="text-xs">{row.category}</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <input
                                list="print-categories"
                                value={row.category}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    category: e.target.value,
                                    isNewCategory: !categories.some(
                                      (c) => categoryKey(c) === categoryKey(e.target.value)
                                    ),
                                  })
                                }
                                aria-label="Categoria"
                                className={inputClass}
                              />
                              {row.isNewCategory && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-chip text-gold">
                                  nova
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {ignored ? (
                            <span className="text-xs">{row.type === 'INCOME' ? 'Receita' : 'Despesa'}</span>
                          ) : (
                            <select
                              value={row.type}
                              onChange={(e) => updateRow(row.id, { type: e.target.value as 'INCOME' | 'EXPENSE' })}
                              aria-label="Tipo"
                              className={inputClass + selectMin}
                            >
                              <option value="EXPENSE">Despesa</option>
                              <option value="INCOME">Receita</option>
                            </select>
                          )}
                        </td>
                        <td className={`py-3 px-4 text-right font-semibold whitespace-nowrap ${ignored ? '' : row.type === 'INCOME' ? 'text-pos ' : 'text-gold '}`}>
                          {ignored ? (
                            <span>{row.type === 'INCOME' ? '+' : '-'} {formatCurrency(row.amount)}</span>
                          ) : (
                            <div>
                              <input
                                inputMode="decimal"
                                value={row.amountText}
                                onChange={(e) => updateRow(row.id, { amountText: e.target.value })}
                                aria-label="Valor"
                                aria-invalid={parseMoneyToCents(row.amountText) === null}
                                className={`${inputClass} min-w-[90px] text-right ${struck ? 'line-through opacity-60' : ''} ${parseMoneyToCents(row.amountText) === null ? 'border-gold' : ''}`}
                              />
                              {parseMoneyToCents(row.amountText) === null && (
                                <span className="block mt-1 text-xs font-medium text-gold">Valor inválido</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {!ignored && (
                            <select
                              value={row.status}
                              onChange={(e) => updateRow(row.id, { status: e.target.value as 'PAID' | 'PENDING' })}
                              aria-label="Status"
                              className={inputClass + selectMin}
                            >
                              <option value="PAID">Pago</option>
                              <option value="PENDING">Pendente</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-5 sm:p-6 border-t border-line">
              <button
                onClick={handleConfirm}
                disabled={selected.length === 0 || confirming || hasInvalid || tooMany || reading}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-ink hover:opacity-90 text-page shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {confirming ? 'Importando transações...' : `Confirmar (${selected.length})`}
              </button>
              {tooMany && (
                <p className="text-xs text-gold mt-2">Importe no máximo {MAX_IMPORT} lançamentos por vez: desmarque alguns.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
