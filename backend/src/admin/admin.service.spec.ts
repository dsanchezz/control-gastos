import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service.js';

const admin = { userId: 'admin-1', rol: 'ADMIN' as const };

function setup() {
  const prisma: any = {
    user: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      findUnique: vi.fn().mockResolvedValue({ id: 'u2' }),
      update: vi.fn().mockResolvedValue({ id: 'u2' }),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  const transactions: any = { listScoped: vi.fn().mockResolvedValue({ items: [], total: 0 }) };
  const summary: any = {
    monthlyScoped: vi.fn().mockResolvedValue({ mes: 12, anio: 2026, ingresos: '0.00', gastos: '0.00' }),
    byCategoryScoped: vi.fn().mockResolvedValue({ items: [{ categoryId: 'c1' }] }),
  };
  return { prisma, transactions, summary, service: new AdminService(prisma, transactions, summary) };
}

describe('AdminService', () => {
  it('lista usuarios sin exponer passwordHash', async () => {
    const { prisma, service } = setup();
    prisma.user.findMany.mockResolvedValue([{ id: 'u2', nombre: 'Ana', _count: { transactions: 3 } }]);
    const r = await service.listUsers({ page: 1, limit: 20 });
    const select = prisma.user.findMany.mock.calls[0][0].select;
    expect(select.passwordHash).toBeUndefined();
    expect(r.items[0]).toEqual({ id: 'u2', nombre: 'Ana', movimientos: 3 });
  });

  it('busca por nombre o email cuando se envía q', async () => {
    const { prisma, service } = setup();
    await service.listUsers({ q: 'ana', page: 1, limit: 20 });
    expect(prisma.user.findMany.mock.calls[0][0].where.OR).toHaveLength(2);
  });

  it('impide que un admin se quite su propio rol o se desactive', async () => {
    const { prisma, service } = setup();
    await expect(service.updateRole(admin, 'admin-1', 'USUARIO')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.updateStatus(admin, 'admin-1', false)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('cambia rol y estado de otro usuario', async () => {
    const { prisma, service } = setup();
    await service.updateRole(admin, 'u2', 'ADMIN');
    await service.updateStatus(admin, 'u2', false);
    expect(prisma.user.update.mock.calls[0][0]).toMatchObject({ where: { id: 'u2' }, data: { rol: 'ADMIN' } });
    expect(prisma.user.update.mock.calls[1][0]).toMatchObject({ where: { id: 'u2' }, data: { activo: false } });
    expect(prisma.user.update.mock.calls[0][0].select.passwordHash).toBeUndefined();
  });

  it('responde 404 si el usuario no existe', async () => {
    const { prisma, service } = setup();
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.updateStatus(admin, 'nope', true)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lista movimientos de todos los usuarios, o de uno si se filtra', async () => {
    const { transactions, service } = setup();
    await service.listTransactions({ page: 1, limit: 20 });
    await service.listTransactions({ page: 1, limit: 20, userId: 'u2' });
    expect(transactions.listScoped.mock.calls[0][0]).toEqual({});
    expect(transactions.listScoped.mock.calls[1][0]).toEqual({ userId: 'u2' });
  });

  it('el resumen global no filtra por usuario e incluye conteo de usuarios', async () => {
    const { prisma, summary, service } = setup();
    prisma.user.count.mockResolvedValueOnce(5).mockResolvedValueOnce(4);
    const r = await service.globalSummary({ mes: 12, anio: 2026 });
    expect(summary.monthlyScoped.mock.calls[0][0]).toEqual({});
    expect(summary.byCategoryScoped.mock.calls[0][0]).toEqual({});
    expect(r.usuarios).toEqual({ total: 5, activos: 4 });
    expect(r.gastoPorCategoria).toHaveLength(1);
  });
});
