import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TransactionsService } from './transactions.service.js';

const user = { userId: 'u1', rol: 'USUARIO' as const };

function setup() {
  const prisma: any = {
    transaction: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(),
      create: vi.fn().mockResolvedValue({ id: 't1' }),
      update: vi.fn(),
      delete: vi.fn(),
    },
    account: { findFirst: vi.fn() },
    category: { findFirst: vi.fn() },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return { prisma, service: new TransactionsService(prisma) };
}

describe('TransactionsService', () => {
  it('lista filtrando siempre por el userId del token', async () => {
    const { prisma, service } = setup();
    await service.list(user, { page: 1, limit: 20, tipo: 'GASTO' } as any);
    expect(prisma.transaction.findMany.mock.calls[0][0].where).toMatchObject({
      userId: 'u1',
      tipo: 'GASTO',
    });
  });

  it('no permite editar ni borrar movimientos de otro usuario', async () => {
    const { prisma, service } = setup();
    prisma.transaction.findFirst.mockResolvedValue(null);
    await expect(service.update(user, 'x', {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(user, 'x')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.transaction.findFirst).toHaveBeenCalledWith({ where: { id: 'x', userId: 'u1' } });
  });

  it('rechaza cuentas que no son del usuario al crear', async () => {
    const { prisma, service } = setup();
    prisma.account.findFirst.mockResolvedValue(null);
    await expect(
      service.create(user, { accountId: 'a', categoryId: 'c', monto: 1, tipo: 'GASTO', fecha: new Date() }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.transaction.create).not.toHaveBeenCalled();
  });

  it('crea el movimiento con el userId del token', async () => {
    const { prisma, service } = setup();
    prisma.account.findFirst.mockResolvedValue({ id: 'a' });
    prisma.category.findFirst.mockResolvedValue({ id: 'c' });
    await service.create(user, { accountId: 'a', categoryId: 'c', monto: 5, tipo: 'INGRESO', fecha: new Date() });
    expect(prisma.transaction.create.mock.calls[0][0].data.userId).toBe('u1');
  });
});
