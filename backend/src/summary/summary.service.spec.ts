import { Prisma } from '@prisma/client';
import { SummaryService } from './summary.service.js';

const user = { userId: 'u1', rol: 'USUARIO' as const };
const D = (n: string) => new Prisma.Decimal(n);

function setup(groupBy: unknown[], cats: unknown[] = []) {
  const prisma: any = {
    transaction: { groupBy: vi.fn().mockResolvedValue(groupBy) },
    category: { findMany: vi.fn().mockResolvedValue(cats) },
  };
  return { prisma, service: new SummaryService(prisma) };
}

describe('SummaryService', () => {
  it('calcula ingresos, gastos y balance con decimales exactos', async () => {
    const { prisma, service } = setup([
      { tipo: 'INGRESO', _sum: { monto: D('1000.10') }, _count: 2 },
      { tipo: 'GASTO', _sum: { monto: D('250.20') }, _count: 3 },
    ]);
    const r = await service.monthly(user, { mes: 12, anio: 2026 });
    expect(r).toMatchObject({ ingresos: '1000.10', gastos: '250.20', balance: '749.90', movimientos: 5 });
    const where = prisma.transaction.groupBy.mock.calls[0][0].where;
    expect(where.userId).toBe('u1');
    expect(where.fecha.gte).toEqual(new Date(Date.UTC(2026, 11, 1)));
    expect(where.fecha.lt).toEqual(new Date(Date.UTC(2027, 0, 1)));
  });

  it('mes sin movimientos devuelve ceros', async () => {
    const { service } = setup([]);
    expect(await service.monthly(user, { mes: 1, anio: 2026 })).toMatchObject({ ingresos: '0.00', gastos: '0.00', balance: '0.00' });
  });

  it('by-category ordena por total y calcula porcentajes', async () => {
    const { service } = setup(
      [
        { categoryId: 'a', _sum: { monto: D('25') }, _count: 1 },
        { categoryId: 'b', _sum: { monto: D('75') }, _count: 2 },
      ],
      [{ id: 'a', nombre: 'Salud', color: '#f00' }, { id: 'b', nombre: 'Alimentos', color: '#0f0' }],
    );
    const r = await service.byCategory(user, { mes: 12, anio: 2026, tipo: 'GASTO' });
    expect(r.total).toBe('100.00');
    expect(r.items.map((i) => [i.nombre, i.porcentaje])).toEqual([['Alimentos', 75], ['Salud', 25]]);
  });
});
