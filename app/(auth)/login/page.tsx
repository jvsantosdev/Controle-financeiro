'use client';

import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const searchParams = useSearchParams();
  const registered = searchParams.get('registered');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: true,
        callbackUrl: '/dashboard',
      });

      if (result?.error) {
        setError('E-mail ou senha incorretos.');
      }
    } catch (err) {
      setError('Ocorreu um erro ao tentar entrar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-serif font-medium tracking-tight text-ink">
          Acessar sua conta
        </h1>
        <p className="text-sm text-mute mt-1.5">
          Insira suas credenciais para visualizar seu painel
        </p>
      </div>

      {registered && (
        <div className="mb-5 p-3.5 bg-chip border border-line text-pos rounded-xl text-sm">
          Conta criada com sucesso! Faça login abaixo.
        </div>
      )}

      {error && (
        <div className="mb-5 p-3.5 bg-chip border border-line text-gold rounded-xl text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-mute"
            >
              Senha
            </label>
          </div>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-page/50 text-ink placeholder-mute text-sm focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
            placeholder="••••••••"
            required
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm bg-ink hover:opacity-90 text-page shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'Entrando...' : 'Entrar na plataforma'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-mute">
        Ainda não tem conta?{' '}
        <Link
          href="/register"
          className="font-semibold text-pos hover:underline underline-offset-4"
        >
          Criar cadastro grátis
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute animate-pulse">
          Carregando...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
