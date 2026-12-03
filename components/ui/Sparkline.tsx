import { useId } from 'react';
import { sparklinePath } from '@/lib/ui/sparkline';

const W = 150;
const H = 46;

/** Linha de evolução (ex.: saldo líquido por mês). Não renderiza nada com menos de 2 pontos. */
export default function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const id = useId();
  const path = sparklinePath(values, W, H - 6);
  if (!path) return null;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Resultado líquido por mês" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--pos)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--pos)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform="translate(0 3)">
        <path d={path.area} fill={`url(#${id})`} />
        <path d={path.line} fill="none" stroke="var(--pos)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
