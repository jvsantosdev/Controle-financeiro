import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import Icon from '@/components/ui/Icon';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-page text-ink flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <Icon name="coin" className="h-6 w-6 text-gold" />
          <span className="font-serif italic text-2xl tracking-tight">finflow</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="w-full max-w-md mx-auto my-8">
        <div className="bg-card p-8 sm:p-10 rounded-[14px] border border-line">{children}</div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-center py-4 text-xs text-mute">
        © {new Date().getFullYear()} Finflow. Controle financeiro pessoal.
      </footer>
    </div>
  );
}
