'use client';

import { useEffect, useRef, useState } from 'react';
import { categoryKey } from '@/lib/finance/categories';
import { formatCurrency, formatDatePtBR } from '@/lib/validation';
import { resizeImageForUpload } from '@/lib/client/resize-image';
import { parseMoneyToCents, formatCentsForInput } from '@/lib/client/money';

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

interface Row extends PrintItem {
  id: number;
  checked: boolean;
  amountText: string;
  status: 'PAID' | 'PENDING';
}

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
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40';

export default function PrintImport() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    fetch('/api/payment-methods')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setPaymentMethods(data);
      })
      .catch(() => {});
  }, []);

  const handleFileSelect = (selected: File | undefined) => {
    if (!selected) return;
    setFile(selected);
    setRows(null);
    setWarnings([]);
    setError(null);
    setSuccess(null);
  };

  const handleRead = async () => {
    if (!file) return;
    try {
      setReading(true);
      setError(null);
      setSuccess(null);
      const upload = await resizeImageForUpload(file);
      const formData = new FormData();
      formData.append('file', upload);
      const response = await fetch('/api/import/print', { method: 'POST', body: formData });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data?.error || httpMessage(response.status));
      if (!data) throw new Error(httpMessage(response.status));

      const items: PrintItem[] = data.items ?? [];
      setRows(
        items.map((item, i) => ({
          ...item,
          id: i,
          amountText: formatCentsForInput(item.amount),
          checked: !item.ignored && !item.duplicate,
          status: 'PAID' as const,
        }))
      );
      setWarnings(data.warnings ?? []);
      setCategories(data.categories ?? []);
      setRemainingToday(typeof data.remainingToday === 'number' ? data.remainingToday : null);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setReading(false);
    }
  };

  const updateRow = (id: number, patch: Partial<Row>) =>
    setRows((prev) => prev && prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const setAllStatus = (status: 'PAID' | 'PENDING') =>
    setRows((prev) => prev && prev.map((r) => ({ ...r, status })));

  const rowInvalid = (r: Row) => parseMoneyToCents(r.amountText) === null || !/^\d{4}-\d{2}-\d{2}$/.test(r.date);
  const selected = rows?.filter((r) => r.checked && !r.ignored) ?? [];
  const hasInvalid = selected.some(rowInvalid);

  const handleConfirm = async () => {
    if (selected.length === 0) return;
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
      setRows(null);
      setWarnings([]);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="p-4 mb-6 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 rounded-2xl text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-rose-500 font-bold ml-4" aria-label="Fechar">✕</button>
        </div>
      )}

      {success && (
        <div className="p-4 mb-6 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 rounded-2xl text-sm flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="text-emerald-600 font-bold ml-4" aria-label="Fechar">✕</button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-xs">
        <div className="p-3.5 mb-5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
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
            if (!reading) handleFileSelect(e.dataTransfer.files?.[0]);
          }}
          onClick={() => !reading && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
              : file
              ? 'border-emerald-500/50 bg-slate-50/50 dark:bg-slate-950/30'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/30 dark:bg-slate-950/20'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
            disabled={reading}
            className="hidden"
            data-testid="print-file-input"
          />
          {file && previewUrl ? (
            <div className="flex flex-col items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Miniatura do print" className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 object-contain mb-3" />
              <p className="font-semibold text-slate-900 dark:text-white text-base break-all">{file.name}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {(file.size / 1024).toFixed(1)} KB • Clique para escolher outra imagem
              </p>
            </div>
          ) : (
            <div>
              <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl">
                🖼️
              </div>
              <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm sm:text-base">
                Arraste o print ou clique para selecionar
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">PNG, JPEG ou WEBP</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button
            onClick={handleRead}
            disabled={!file || reading || confirming}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {reading ? 'Lendo print...' : 'Ler print'}
          </button>
          {remainingToday !== null && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {remainingToday} leitura(s) restante(s) hoje
            </span>
          )}
        </div>
      </div>

      {rows && (
        <div className="space-y-6">
          {warnings.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-amber-200 dark:border-amber-900/60 p-6 shadow-xs">
              <h3 className="font-bold text-base text-amber-700 dark:text-amber-400 mb-3">
                Avisos ({warnings.length})
              </h3>
              <div className="space-y-2">
                {warnings.map((w, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {w}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Confira antes de gravar</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {rows.length === 0 ? 'Nenhum lançamento encontrado no print.' : `${rows.length} linha(s) lida(s). Edite o que precisar.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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
                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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
                <thead className="bg-slate-50 dark:bg-slate-950/50 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800">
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
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {rows.map((row) => {
                    const ignored = !!row.ignored;
                    const struck = row.duplicate && !row.checked;
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          ignored
                            ? 'bg-slate-50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          {!ignored && (
                            <input
                              type="checkbox"
                              checked={row.checked}
                              onChange={(e) => updateRow(row.id, { checked: e.target.checked })}
                              aria-label={`Importar ${row.description}`}
                              className="w-4 h-4 accent-emerald-500"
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
                                <span className="inline-block mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                                  já lançado{row.checked ? ' (será lançado de novo)' : ''}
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
                                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400">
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
                        <td className={`py-3 px-4 text-right font-semibold whitespace-nowrap ${ignored ? '' : row.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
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
                                className={`${inputClass} min-w-[90px] text-right ${struck ? 'line-through opacity-60' : ''} ${parseMoneyToCents(row.amountText) === null ? 'border-rose-500' : ''}`}
                              />
                              {parseMoneyToCents(row.amountText) === null && (
                                <span className="block mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">Valor inválido</span>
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

            <div className="p-5 sm:p-6 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={handleConfirm}
                disabled={selected.length === 0 || confirming || hasInvalid}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {confirming ? 'Importando transações...' : `Confirmar (${selected.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
