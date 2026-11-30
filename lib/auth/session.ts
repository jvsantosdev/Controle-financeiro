import { getServerSession } from 'next-auth';
import { authOptions } from './config';
import { HttpError } from '@/lib/api/route';

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new HttpError(401, 'Não autenticado');
  }
  return session.user;
}

export async function getCurrentUserId() {
  const user = await getCurrentUser();
  return user.id;
}
