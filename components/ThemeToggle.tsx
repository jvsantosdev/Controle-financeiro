'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const track = 'relative inline-block h-[18px] w-[34px] shrink-0 rounded-full bg-line';

  if (!mounted) {
    return <span className={track} aria-hidden="true" />;
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Alternar tema claro/escuro"
      title={isDark ? 'Tema escuro' : 'Tema claro'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={`${track} cursor-pointer transition-colors`}
    >
      <span
        className={`absolute top-[3px] h-3 w-3 rounded-full bg-ink transition-all duration-200 ${
          isDark ? 'left-[3px]' : 'left-[19px]'
        }`}
      />
    </button>
  );
}
