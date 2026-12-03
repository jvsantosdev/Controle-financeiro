'use client';

import { useState, useEffect } from 'react';
import Icon from '@/components/ui/Icon';
import AppShell from '@/components/layout/AppShell';

export default function CardsPage() {
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    type: 'CREDIT_CARD',
    name: '',
    lastFourDigits: '',
    closingDay: '',
    dueDay: '',
  });

  const fetchPaymentMethods = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/payment-methods');
      if (!response.ok) throw new Error('Falha ao carregar métodos de pagamento');

      const data = await response.json();
      setPaymentMethods(data);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentMethods();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const payload = {
        ...formData,
        closingDay: formData.closingDay ? parseInt(formData.closingDay) : undefined,
        dueDay: formData.dueDay ? parseInt(formData.dueDay) : undefined,
      };

      const url = editingId ? `/api/payment-methods/${editingId}` : '/api/payment-methods';
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Erro ao salvar');
      }

      setShowForm(false);
      setEditingId(null);
      setFormData({
        type: 'CREDIT_CARD',
        name: '',
        lastFourDigits: '',
        closingDay: '',
        dueDay: '',
      });

      fetchPaymentMethods();
    } catch (err: any) {
      alert('Erro: ' + err.message);
    }
  };

  const handleEdit = (method: any) => {
    setFormData({
      type: method.type,
      name: method.name,
      lastFourDigits: method.lastFourDigits || '',
      closingDay: method.closingDay?.toString() || '',
      dueDay: method.dueDay?.toString() || '',
    });
    setEditingId(method.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este método de pagamento?')) return;

    try {
      const response = await fetch(`/api/payment-methods/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Falha ao excluir');

      fetchPaymentMethods();
    } catch (err: any) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  const typeLabels = {
    CREDIT_CARD: 'Cartão de Crédito',
    DEBIT_CARD: 'Cartão de Débito',
    PIX: 'PIX',
    CASH: 'Dinheiro',
    OTHER: 'Outro',
  };

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight text-ink">
            Cartões & Formas de Pagamento
          </h1>
          <p className="text-sm text-mute mt-1">
            Controle datas de fechamento e vencimento para otimizar suas faturas.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({
              type: 'CREDIT_CARD',
              name: '',
              lastFourDigits: '',
              closingDay: '',
              dueDay: '',
            });
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-ink hover:opacity-90 text-page font-medium text-sm rounded-xl shadow-sm transition-all active:scale-[0.98]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span>Novo Cartão / Método</span>
        </button>
      </div>

      {/* Form Drawer / Modal Area */}
      {showForm && (
        <div className="bg-card p-6 sm:p-8 rounded-[14px] border border-line/80 shadow-lg mb-8 animate-fade-in">
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-line">
            <h2 className="text-lg font-serif font-medium text-ink">
              {editingId ? 'Editar Método de Pagamento' : 'Novo Método de Pagamento'}
            </h2>
            <button
              onClick={() => setShowForm(false)}
              className="text-mute hover:text-mute"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
                  Tipo *
                </label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
                  required
                >
                  <option value="CREDIT_CARD">Cartão de Crédito</option>
                  <option value="DEBIT_CARD">Cartão de Débito</option>
                  <option value="PIX">PIX</option>
                  <option value="CASH">Dinheiro</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
                  Nome ou Instituição *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
                  placeholder="Ex: Nubank Ultravioleta, Inter Black"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
                  Últimos 4 Dígitos
                </label>
                <input
                  type="text"
                  name="lastFourDigits"
                  value={formData.lastFourDigits}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink font-mono"
                  placeholder="4821"
                  maxLength={4}
                />
              </div>

              {formData.type === 'CREDIT_CARD' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
                      Dia de Fechamento (1-31)
                    </label>
                    <input
                      type="number"
                      name="closingDay"
                      value={formData.closingDay}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
                      placeholder="Ex: 10"
                      min="1"
                      max="31"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5">
                      Dia de Vencimento (1-31)
                    </label>
                    <input
                      type="number"
                      name="dueDay"
                      value={formData.dueDay}
                      onChange={handleChange}
                      className="w-full px-3.5 py-2.5 bg-page border border-line rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gold text-ink"
                      placeholder="Ex: 17"
                      min="1"
                      max="31"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-xl border border-line text-ink text-sm font-medium hover:bg-chip transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-ink hover:opacity-90 text-page text-sm font-semibold shadow-sm transition-all"
              >
                {editingId ? 'Salvar Alterações' : 'Cadastrar Método'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cards List Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="bg-card p-6 rounded-[14px] border border-line/80 animate-pulse h-48"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-4 bg-chip text-gold rounded-xl text-sm mb-6">{error}</div>
      ) : paymentMethods.length === 0 ? (
        <div className="bg-card p-16 rounded-[14px] border border-line/80 text-center shadow-xs">
          <div className="w-12 h-12 rounded-[14px] bg-chip text-gold flex items-center justify-center mx-auto mb-3">
            <Icon name="card" className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-ink mb-1">
            Nenhum método cadastrado
          </p>
          <p className="text-xs text-mute max-w-sm mx-auto mb-6">
            Adicione seus cartões de crédito, contas com PIX ou débito para vincular nas suas compras.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2.5 bg-ink hover:opacity-90 text-page text-xs font-semibold rounded-xl shadow-xs"
          >
            Adicionar primeiro método
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paymentMethods.map((method: any) => {
            const isCredit = method.type === 'CREDIT_CARD';
            return (
              <div
                key={method.id}
                className={`p-6 rounded-[14px] border transition-all relative overflow-hidden group shadow-xs border-line/80 text-ink ${
                  isCredit ? '' : 'bg-card'
                }`}
                style={
                  isCredit
                    ? { background: 'linear-gradient(135deg, var(--card-art-from), var(--card-art-to))' }
                    : undefined
                }
              >
                <div className="flex items-start justify-between mb-8">
                  <div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-2 ${
                        isCredit
                          ? 'bg-gold/20 text-gold border border-gold/30'
                          : 'bg-chip text-mute '
                      }`}
                    >
                      {typeLabels[method.type as keyof typeof typeLabels]}
                    </span>
                    <h3 className="font-serif text-xl tracking-tight">{method.name}</h3>
                  </div>
                  <div className="text-xl">
                    <Icon name={isCredit ? 'card' : method.type === 'PIX' ? 'swap' : 'coin'} className="h-5 w-5 text-gold" />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-mono mb-4">
                  <span className="text-mute">
                    {method.lastFourDigits ? `•••• •••• •••• ${method.lastFourDigits}` : 'Sem número'}
                  </span>
                </div>

                {isCredit && (method.closingDay || method.dueDay) && (
                  <div className="pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-mute">
                    <span>Fecha dia: <strong>{method.closingDay || '—'}</strong></span>
                    <span>Vence dia: <strong>{method.dueDay || '—'}</strong></span>
                  </div>
                )}

                <div className={`flex justify-end gap-3 pt-3 mt-3 border-t text-xs ${isCredit ? 'border-line/60' : 'border-line '}`}>
                  <button
                    onClick={() => handleEdit(method)}
                    className="font-medium text-mute hover:text-ink"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(method.id)}
                    className="font-medium text-gold hover:underline"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
