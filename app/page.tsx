import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import Icon, { type IconName } from '@/components/ui/Icon';
import Sparkline from '@/components/ui/Sparkline';

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'swap',
    title: 'Fluxo de caixa real',
    text: 'Registre entradas e saídas com categorias e filtros por período.',
  },
  {
    icon: 'card',
    title: 'Cartões e faturas',
    text: 'Acompanhe fechamento e vencimento de cada cartão para planejar a fatura.',
  },
  {
    icon: 'target',
    title: 'Metas de poupança',
    text: 'Defina alvos com prazo e veja o quanto já guardou em barras de progresso.',
  },
  {
    icon: 'upload',
    title: 'Importação de extratos',
    text: 'Traga um CSV ou um print do comprovante e confira tudo antes de gravar.',
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-page text-ink flex flex-col selection:bg-gold/20">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Icon name="coin" className="h-6 w-6 text-gold" />
          <span className="font-serif italic text-2xl tracking-tight">finflow</span>
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          <ThemeToggle />
          <Link href="/login" className="text-sm font-medium text-mute hover:text-ink transition-colors">
            Entrar
          </Link>
          <Link
            href="/register"
            className="text-sm font-medium bg-ink text-page px-4 py-2 rounded-[10px] hover:opacity-90 transition-opacity"
          >
            Criar conta
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 pt-16 pb-24">
        <section className="max-w-3xl">
          <p className="text-xs uppercase tracking-[0.14em] text-mute mb-6">Controle financeiro pessoal</p>
          <h1 className="font-serif font-normal text-5xl sm:text-7xl leading-[1.02] tracking-tight mb-8">
            Suas finanças, <span className="italic text-gold">em ordem</span> e à vista.
          </h1>
          <p className="text-lg text-mute max-w-xl mb-10 leading-relaxed">
            Entradas, saídas, cartões e metas num só lugar, com uma leitura calma do que
            entrou, do que saiu e do que sobrou.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/register"
              className="px-7 py-3.5 rounded-[10px] bg-ink text-page font-semibold text-base hover:opacity-90 transition-opacity text-center"
            >
              Começar agora, é grátis
            </Link>
            <Link
              href="/login"
              className="px-7 py-3.5 rounded-[10px] border border-line text-ink font-semibold text-base hover:border-gold transition-colors text-center"
            >
              Já tenho conta
            </Link>
          </div>
        </section>

        <section
          aria-label="Exemplo do painel"
          className="mt-20 bg-card rounded-[14px] border border-line p-6 sm:p-8"
        >
          <div className="flex items-end justify-between gap-6 pb-6 mb-6 border-b border-dashed border-line">
            <div>
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-1.5">Saldo do mês (exemplo)</p>
              <p className="font-serif italic text-5xl leading-none">
                <span className="not-italic font-sans text-base text-mute mr-1">R$</span>3.184,60
              </p>
            </div>
            <Sparkline values={[36, 40, 38, 52, 48, 66, 60, 78, 92]} className="w-32 sm:w-44 h-12" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-[10px] bg-page">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-1">Entradas</p>
              <p className="font-mono text-lg text-pos flex items-center gap-1.5">
                <Icon name="arrow-up" className="h-3.5 w-3.5" />4.200,00
              </p>
            </div>
            <div className="p-4 rounded-[10px] bg-page">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-1">Saídas</p>
              <p className="font-mono text-lg text-gold flex items-center gap-1.5">
                <Icon name="arrow-down" className="h-3.5 w-3.5" />1.015,40
              </p>
            </div>
            <div className="p-4 rounded-[10px] bg-page">
              <p className="text-[10px] uppercase tracking-[0.1em] text-mute mb-1">Economia</p>
              <p className="font-mono text-lg">75,8%</p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-16 text-left">
          {FEATURES.map((f) => (
            <div key={f.title} className="p-6 rounded-[14px] bg-card border border-line">
              <span className="w-9 h-9 rounded-full bg-chip text-gold flex items-center justify-center mb-4">
                <Icon name={f.icon} className="h-4 w-4" />
              </span>
              <h3 className="font-serif text-xl mb-2">{f.title}</h3>
              <p className="text-sm text-mute leading-relaxed">{f.text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="w-full border-t border-line py-8 px-6 text-center text-xs text-mute">
        <p>© {new Date().getFullYear()} Finflow. Controle financeiro pessoal.</p>
      </footer>
    </div>
  );
}
