import { Injectable } from '@nestjs/common';
import { Prisma, TxType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import type { ByCategoryQueryDto, SummaryQueryDto, TrendQueryDto } from './dto/summary.dto.js';
import { monthRange, shiftMonth } from './month-range.js';

const ZERO = new Prisma.Decimal(0);

@Injectable()
export class SummaryService {
  constructor(private prisma: PrismaService) {}

  private range(q: SummaryQueryDto) {
    return monthRange(q.mes, q.anio);
  }

  // userId siempre del token.
  monthly(user: AuthUser, q: SummaryQueryDto) {
    return this.monthlyScoped({ userId: user.userId }, q);
  }

  byCategory(user: AuthUser, q: ByCategoryQueryDto) {
    return this.byCategoryScoped({ userId: user.userId }, q);
  }

  /** Resumen mensual sobre un alcance arbitrario (p. ej. todos los usuarios, para ADMIN). */
  async monthlyScoped(scope: Prisma.TransactionWhereInput, q: SummaryQueryDto) {
    const { mes, anio, desde, hasta } = this.range(q);
    const rows = await this.prisma.transaction.groupBy({
      by: ['tipo'],
      where: { ...scope, fecha: { gte: desde, lt: hasta } },
      _sum: { monto: true },
      _count: true,
    });
    const pick = (t: TxType) => rows.find((r) => r.tipo === t);
    const ingresos = pick('INGRESO')?._sum.monto ?? ZERO;
    const gastos = pick('GASTO')?._sum.monto ?? ZERO;
    return {
      mes,
      anio,
      ingresos: ingresos.toFixed(2),
      gastos: gastos.toFixed(2),
      balance: ingresos.minus(gastos).toFixed(2),
      movimientos: (pick('INGRESO')?._count ?? 0) + (pick('GASTO')?._count ?? 0),
    };
  }

  /** Ingresos, gastos y balance por mes, incluidos los meses sin movimientos. */
  async trend(user: AuthUser, q: TrendQueryDto) {
    const fin = monthRange(q.mes, q.anio);
    const inicio = monthRange(...shiftMonth(fin.mes, fin.anio, -(q.meses - 1)));
    // Prisma no agrupa por mes con groupBy: consulta parametrizada con date_trunc.
    const rows = await this.prisma.$queryRaw<{ mes: Date; tipo: TxType; total: Prisma.Decimal }[]>`
      SELECT date_trunc('month', "fecha") AS mes, "tipo", SUM("monto") AS total
      FROM "transactions"
      WHERE "userId" = ${user.userId} AND "fecha" >= ${inicio.desde} AND "fecha" < ${fin.hasta}
      GROUP BY 1, 2`;

    const total = (mes: number, anio: number, tipo: TxType) =>
      new Prisma.Decimal(
        rows.find(
          (r) => r.tipo === tipo && r.mes.getUTCMonth() + 1 === mes && r.mes.getUTCFullYear() === anio,
        )?.total ?? 0,
      );

    const items = Array.from({ length: q.meses }, (_, i) => {
      const [mes, anio] = shiftMonth(inicio.mes, inicio.anio, i);
      const ingresos = total(mes, anio, 'INGRESO');
      const gastos = total(mes, anio, 'GASTO');
      return {
        mes,
        anio,
        ingresos: ingresos.toFixed(2),
        gastos: gastos.toFixed(2),
        balance: ingresos.minus(gastos).toFixed(2),
      };
    });
    return { meses: q.meses, items };
  }

  async byCategoryScoped(scope: Prisma.TransactionWhereInput, q: ByCategoryQueryDto) {
    const { mes, anio, desde, hasta } = this.range(q);
    const rows = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { ...scope, tipo: q.tipo, fecha: { gte: desde, lt: hasta } },
      _sum: { monto: true },
      _count: true,
    });
    const cats = await this.prisma.category.findMany({
      where: { id: { in: rows.map((r) => r.categoryId) } },
      select: { id: true, nombre: true, color: true },
    });
    const total = rows.reduce((a, r) => a.plus(r._sum.monto ?? ZERO), ZERO);
    const items = rows
      .map((r) => {
        const total_cat = r._sum.monto ?? ZERO;
        const c = cats.find((x) => x.id === r.categoryId);
        return {
          categoryId: r.categoryId,
          nombre: c?.nombre ?? 'Sin categoría',
          color: c?.color ?? '#607d8b',
          total: total_cat.toFixed(2),
          movimientos: r._count,
          porcentaje: total.isZero() ? 0 : Number(total_cat.div(total).times(100).toFixed(1)),
          _n: total_cat,
        };
      })
      .sort((a, b) => b._n.comparedTo(a._n))
      .map(({ _n, ...rest }) => rest);
    return { mes, anio, tipo: q.tipo, total: total.toFixed(2), items };
  }
}
