'use client';

import { signOut } from 'next-auth/react';
import Icon from '@/components/ui/Icon';

export default function LogoutButton() {
  const handleLogout = async () => {
    await signOut({ redirect: true, callbackUrl: '/' });
  };

  return (
    <button
      onClick={handleLogout}
      className="p-1.5 rounded-lg text-mute hover:text-gold hover:bg-chip transition-colors"
      title="Sair da conta"
      aria-label="Sair da conta"
    >
      <Icon name="logout" className="h-5 w-5" />
    </button>
  );
}
