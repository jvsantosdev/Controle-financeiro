'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao criar conta');
      }

      router.push('/login?registered=true');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-serif font-medium tracking-tight text-ink">
          Criar nova conta
        </h1>
        <p className="text-sm text-mute mt-1.5">
          Comece a organizar suas finanças em menos de um minuto
        </p>
      </div>

      {error && (
        <div className="mb-5 p-3.5 bg-chip border border-line text-gold rounded-xl text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5"
          >
            Nome completo
          </label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-page/50 text-ink placeholder-mute text-sm focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
            placeholder="Seu nome"
            required
            autoComplete="name"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5"
          >
            E-mail
          </label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-page/50 text-ink placeholder-mute text-sm focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
            placeholder="seu@email.com"
            required
            autoComplete="email"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-semibold uppercase tracking-wider text-mute mb-1.5"
          >
            Senha (mínimo 6 dígitos)
          </label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-page/50 text-ink placeholder-mute text-sm focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
            placeholder="••••••••"
            required
            minLength={6}
            autoComplete="new-password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm bg-ink hover:opacity-90 text-page shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'Criando conta...' : 'Cadastrar gratuitamente'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-mute">
        Já possui uma conta?{' '}
        <Link
          href="/login"
          className="font-semibold text-pos hover:underline underline-offset-4"
        >
          Fazer login
        </Link>
      </p>
    </div>
  );
}
