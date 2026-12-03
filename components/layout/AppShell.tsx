'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import ThemeToggle from '@/components/ThemeToggle';
import LogoutButton from '@/components/auth/LogoutButton';
import Icon, { type IconName } from '@/components/ui/Icon';

interface AppShellProps {
  children: React.ReactNode;
}

const navigation: { name: string; href: string; icon: IconName }[] = [
  { name: 'Início', href: '/dashboard', icon: 'home-nav' },
  { name: 'Transações', href: '/transactions', icon: 'swap' },
  { name: 'Cartões & Contas', href: '/cards', icon: 'card' },
  { name: 'Orçamentos', href: '/budgets', icon: 'pie' },
  { name: 'Metas', href: '/goals', icon: 'target' },
  { name: 'Importar', href: '/import', icon: 'upload' },
];

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userName = session?.user?.name || session?.user?.email?.split('@')[0] || 'Usuário';
  const userInitial = (session?.user?.name?.[0] || session?.user?.email?.[0] || 'U').toUpperCase();

  return (
    <div className="min-h-screen bg-page text-ink flex flex-col md:flex-row">
      {/* Cabeçalho mobile */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-side border-b border-line sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-mute hover:text-ink transition-colors"
            aria-label="Abrir menu"
          >
            <Icon name={mobileMenuOpen ? 'close' : 'menu'} className="h-6 w-6" />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            <Icon name="coin" className="h-5 w-5 text-gold" />
            <span className="font-serif italic text-xl tracking-tight">finflow</span>
          </Link>
        </div>
        <ThemeToggle />
      </header>

      {/* Menu lateral */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-side border-r border-line flex flex-col transition-transform duration-200 ease-in-out md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-6 pt-7 pb-5 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Icon name="coin" className="h-6 w-6 text-gold" />
            <span className="font-serif italic text-2xl tracking-tight leading-none">finflow</span>
          </Link>
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
        </div>

        <div className="px-4 pb-3">
          <Link
            href="/transactions/new"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-[10px] bg-ink text-page font-medium text-sm hover:opacity-90 transition-opacity"
          >
            <Icon name="plus" className="h-4 w-4" />
            <span>Nova transação</span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive =
              pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-medium transition-colors ${
                  isActive ? 'bg-ink text-page' : 'text-mute hover:text-ink hover:bg-chip'
                }`}
              >
                <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-chip text-ink font-semibold text-xs flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-ink truncate">{userName}</p>
                <p className="text-[11px] text-mute truncate">{session?.user?.email}</p>
              </div>
            </div>
            <div className="shrink-0">
              <LogoutButton />
            </div>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-ink/30 z-40 md:hidden"
          aria-hidden="true"
        />
      )}

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
    </div>
  );
}
