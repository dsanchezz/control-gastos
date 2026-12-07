import { Prisma } from '@prisma/client';
import { shiftMonth } from './month-range.js';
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

  it('trend devuelve N meses (cruzando de año) y rellena con ceros los meses sin movimientos', async () => {
    const { prisma, service } = setup([]);
    prisma.$queryRaw = vi.fn().mockResolvedValue([
      { mes: new Date(Date.UTC(2026, 11, 1)), tipo: 'INGRESO', total: D('1000') },
      { mes: new Date(Date.UTC(2026, 11, 1)), tipo: 'GASTO', total: D('400.50') },
      { mes: new Date(Date.UTC(2027, 1, 1)), tipo: 'GASTO', total: D('20') },
    ]);
    const r = await service.trend(user, { meses: 3, mes: 2, anio: 2027 });

    expect(r.items.map((i) => [i.mes, i.anio])).toEqual([[12, 2026], [1, 2027], [2, 2027]]);
    expect(r.items[0]).toMatchObject({ ingresos: '1000.00', gastos: '400.50', balance: '599.50' });
    expect(r.items[1]).toMatchObject({ ingresos: '0.00', gastos: '0.00', balance: '0.00' });
    expect(r.items[2]).toMatchObject({ gastos: '20.00', balance: '-20.00' });

    // Consulta parametrizada: userId y rango van como parámetros, no concatenados.
    const [, ...params] = prisma.$queryRaw.mock.calls[0];
    expect(params).toEqual(['u1', new Date(Date.UTC(2026, 11, 1)), new Date(Date.UTC(2027, 2, 1))]);
  });
});

describe('shiftMonth', () => {
  it.each([
    [1, 2027, -1, [12, 2026]],
    [12, 2026, 1, [1, 2027]],
    [6, 2026, -17, [1, 2025]],
    [3, 2026, 0, [3, 2026]],
  ])('%i/%i %+i => %j', (mes, anio, delta, esperado) => {
    expect(shiftMonth(mes, anio, delta)).toEqual(esperado);
  });
});
