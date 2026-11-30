import { prisma } from '@/lib/db';
import { badRequest } from '@/lib/api/route';

/** Garante que o método de pagamento pertence ao usuário. Sem id (ausente/nulo) não há o que validar. */
export async function assertOwnPaymentMethod(
  userId: string,
  paymentMethodId?: string | null,
): Promise<void> {
  if (!paymentMethodId) return;
  const method = await prisma.paymentMethod.findFirst({
    where: { id: paymentMethodId, userId },
    select: { id: true },
  });
  if (!method) throw badRequest('Método de pagamento inválido');
}
