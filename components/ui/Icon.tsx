import type { CategoryIconKey } from '@/lib/ui/category-icon';

export type IconName =
  | CategoryIconKey
  | 'coin'
  | 'home-nav'
  | 'swap'
  | 'card'
  | 'pie'
  | 'target'
  | 'upload'
  | 'arrow-up'
  | 'arrow-down'
  | 'plus'
  | 'menu'
  | 'close'
  | 'logout'
  | 'clock'
  | 'edit'
  | 'trash'
  | 'file';

const PATHS: Record<IconName, React.ReactNode> = {
  cart: <path d="M4 5h2l2 10h9l2-7H7" />,
  bus: (
    <>
      <rect x="5" y="4" width="14" height="13" rx="2" />
      <path d="M5 12h14M8 20v-3m8 3v-3" />
    </>
  ),
  pill: <rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)" />,
  home: <path d="M4 11l8-6 8 6v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1v-8z" />,
  fun: <path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L12 4z" />,
  food: <path d="M7 3v8a2 2 0 002 2v8m0-18v6m-4-6v6m12-6c-2 1-3 4-3 7h3v10" />,
  other: (
    <>
      <path d="M4 12l8-8h8v8l-8 8-8-8z" />
      <circle cx="15.5" cy="8.5" r="1" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.4 0-2.4.8-2.4 1.9 0 2.7 5.2 1.3 5.2 4 0 1.1-1.1 1.9-2.6 1.9-1.2 0-2.2-.5-2.8-1.4M12 6.5V8m0 8v1.5" />
    </>
  ),
  'home-nav': <path d="M4 11l8-6 8 6v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1v-8z" />,
  swap: <path d="M5 8h13m0 0l-3-3m3 3l-3 3M19 16H6m0 0l3-3m-3 3l3 3" />,
  card: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
    </>
  ),
  pie: <path d="M12 3v9h9a9 9 0 11-9-9z" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  upload: <path d="M12 16V5m0 0l-4 4m4-4l4 4M5 19h14" />,
  'arrow-up': <path d="M7 17L17 7M9 7h8v8" />,
  'arrow-down': <path d="M7 7l10 10M17 9v8H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  logout: <path d="M10 5H6a1 1 0 00-1 1v12a1 1 0 001 1h4m5-4l4-4m0 0l-4-4m4 4H9" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />,
  trash: <path d="M5 7h14M10 11v6m4-6v6M6 7l1 12h10l1-12M9 7V4h6v3" />,
  file: (
    <>
      <path d="M6 3h8l4 4v14H6V3z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

/** Ícone de traço 24x24 que herda a cor do texto (`currentColor`). */
export default function Icon({ name, className = 'h-4 w-4' }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
