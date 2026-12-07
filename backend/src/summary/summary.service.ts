import { Injectable } from '@nestjs/common';
import { Prisma, TxType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import type { ByCategoryQueryDto, SummaryQueryDto } from './dto/summary.dto.js';

const ZERO = new Prisma.Decimal(0);

@Injectable()
export class SummaryService {
  constructor(private prisma: PrismaService) {}

  /** Rango [inicio, fin) del mes en UTC; por defecto el mes actual. */
  private range(q: SummaryQueryDto) {
    const now = new Date();
    const mes = q.mes ?? now.getUTCMonth() + 1;
    const anio = q.anio ?? now.getUTCFullYear();
    return {
      mes,
      anio,
      desde: new Date(Date.UTC(anio, mes - 1, 1)),
      hasta: new Date(Date.UTC(anio, mes, 1)),
    };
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
