import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BudgetsService, estadoDe } from './budgets.service.js';

const user = { userId: 'u1', rol: 'USUARIO' as const };
const D = (n: string) => new Prisma.Decimal(n);
const cat = { id: 'c1', nombre: 'Comida', color: '#f00' };

function setup() {
  const prisma: any = {
    budget: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
      upsert: vi.fn().mockResolvedValue({ id: 'b1' }),
      update: vi.fn(),
      delete: vi.fn(),
    },
    transaction: { groupBy: vi.fn().mockResolvedValue([]) },
    category: { findFirst: vi.fn() },
  };
  return { prisma, service: new BudgetsService(prisma) };
}

describe('estadoDe', () => {
  it.each([
    ['0', '100', 'ok'],
    ['79.99', '100', 'ok'],
    ['80', '100', 'alerta'],
    ['100', '100', 'alerta'],
    ['100.01', '100', 'excedido'],
  ])('gastado %s de %s => %s', (g, l, esperado) => {
    expect(estadoDe(D(g), D(l))).toBe(esperado);
  });
});

describe('BudgetsService', () => {
  it('calcula gastado, restante, porcentaje y estado del mes, filtrando por el token', async () => {
    const { prisma, service } = setup();
    prisma.budget.findMany.mockResolvedValue([
      { id: 'b1', categoryId: 'c1', mes: 12, anio: 2026, limite: D('1000'), category: cat },
      { id: 'b2', categoryId: 'c2', mes: 12, anio: 2026, limite: D('500'), category: { ...cat, id: 'c2' } },
    ]);
    prisma.transaction.groupBy.mockResolvedValue([{ categoryId: 'c1', _sum: { monto: D('850.50') } }]);

    const r = await service.list(user, { mes: 12, anio: 2026 });

    expect(prisma.budget.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1', mes: 12, anio: 2026 });
    const where = prisma.transaction.groupBy.mock.calls[0][0].where;
    expect(where).toMatchObject({ userId: 'u1', tipo: 'GASTO' });
    expect(where.fecha.gte).toEqual(new Date(Date.UTC(2026, 11, 1)));
    expect(where.fecha.lt).toEqual(new Date(Date.UTC(2027, 0, 1)));

    expect(r.items[0]).toMatchObject({
      id: 'b1',
      gastado: '850.50',
      restante: '149.50',
      porcentaje: 85.1,
      estado: 'alerta',
    });
    expect(r.items[1]).toMatchObject({ id: 'b2', gastado: '0.00', porcentaje: 0, estado: 'ok' });
    expect(r.alertas).toBe(1);
  });

  it('sin presupuestos no consulta movimientos', async () => {
    const { prisma, service } = setup();
    const r = await service.list(user, { mes: 1, anio: 2027 });
    expect(r.items).toEqual([]);
    expect(prisma.transaction.groupBy).not.toHaveBeenCalled();
  });

  it('hace upsert por usuario, categoría y mes con el userId del token', async () => {
    const { prisma, service } = setup();
    prisma.category.findFirst.mockResolvedValue({ tipo: 'GASTO' });
    await service.upsert(user, { categoryId: 'c1', mes: 12, anio: 2026, limite: 900 });
    const args = prisma.budget.upsert.mock.calls[0][0];
    expect(args.where.userId_categoryId_mes_anio).toEqual({ userId: 'u1', categoryId: 'c1', mes: 12, anio: 2026 });
    expect(args.create.userId).toBe('u1');
    expect(args.update).toEqual({ limite: 900 });
  });

  it('rechaza categorías ajenas o de ingreso', async () => {
    const { prisma, service } = setup();
    const dto = { categoryId: 'c9', mes: 12, anio: 2026, limite: 100 };
    prisma.category.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ tipo: 'INGRESO' });
    await expect(service.upsert(user, dto)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.upsert(user, dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.budget.upsert).not.toHaveBeenCalled();
  });

  it('no permite editar ni borrar presupuestos de otro usuario', async () => {
    const { prisma, service } = setup();
    prisma.budget.findFirst.mockResolvedValue(null);
    await expect(service.update(user, 'x', { limite: 1 })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(user, 'x')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.budget.findFirst).toHaveBeenCalledWith({ where: { id: 'x', userId: 'u1' } });
  });
});
