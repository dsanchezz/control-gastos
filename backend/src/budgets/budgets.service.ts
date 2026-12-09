import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SummaryQueryDto } from '../summary/dto/summary.dto.js';
import { monthRange } from '../summary/month-range.js';
import type { CreateBudgetDto, UpdateBudgetDto } from './dto/budget.dto.js';

const ZERO = new Prisma.Decimal(0);
/** Porcentaje a partir del cual un presupuesto pasa a "alerta". */
export const UMBRAL_ALERTA = 80;

export type EstadoPresupuesto = 'ok' | 'alerta' | 'excedido';

export function estadoDe(gastado: Prisma.Decimal, limite: Prisma.Decimal): EstadoPresupuesto {
  if (gastado.greaterThan(limite)) return 'excedido';
  if (gastado.times(100).greaterThanOrEqualTo(limite.times(UMBRAL_ALERTA))) return 'alerta';
  return 'ok';
}

@Injectable()
export class BudgetsService {
  constructor(private prisma: PrismaService) {}

  // userId siempre del token.
  async list(user: AuthUser, q: SummaryQueryDto) {
    const { mes, anio, desde, hasta } = monthRange(q.mes, q.anio);
    const budgets = await this.prisma.budget.findMany({
      where: { userId: user.userId, mes, anio },
      include: { category: { select: { id: true, nombre: true, color: true } } },
    });
    const gastos = budgets.length
      ? await this.prisma.transaction.groupBy({
          by: ['categoryId'],
          where: {
            userId: user.userId,
            tipo: 'GASTO',
            categoryId: { in: budgets.map((b) => b.categoryId) },
            fecha: { gte: desde, lt: hasta },
          },
          _sum: { monto: true },
        })
      : [];

    const items = budgets
      .map((b) => {
        const gastado = gastos.find((g) => g.categoryId === b.categoryId)?._sum.monto ?? ZERO;
        const pct = gastado.div(b.limite).times(100);
        return {
          id: b.id,
          categoryId: b.categoryId,
          categoria: b.category.nombre,
          color: b.category.color,
          mes: b.mes,
          anio: b.anio,
          limite: b.limite.toFixed(2),
          gastado: gastado.toFixed(2),
          restante: b.limite.minus(gastado).toFixed(2),
          porcentaje: Number(pct.toFixed(1)),
          estado: estadoDe(gastado, b.limite),
        };
      })
      // Lo más cercano a excederse primero.
      .sort((a, b) => b.porcentaje - a.porcentaje);

    return {
      mes,
      anio,
      items,
      alertas: items.filter((i) => i.estado !== 'ok').length,
    };
  }

  /** Crea el presupuesto o, si ya existe para esa categoría y mes, actualiza su límite. */
  async upsert(user: AuthUser, dto: CreateBudgetDto) {
    await this.assertCategory(user, dto.categoryId);
    return this.prisma.budget.upsert({
      where: {
        userId_categoryId_mes_anio: {
          userId: user.userId,
          categoryId: dto.categoryId,
          mes: dto.mes,
          anio: dto.anio,
        },
      },
      create: { ...dto, userId: user.userId },
      update: { limite: dto.limite },
    });
  }

  async update(user: AuthUser, id: string, dto: UpdateBudgetDto) {
    await this.findOwn(user, id);
    return this.prisma.budget.update({ where: { id }, data: { limite: dto.limite } });
  }

  async remove(user: AuthUser, id: string) {
    await this.findOwn(user, id);
    await this.prisma.budget.delete({ where: { id } });
  }

  private async findOwn(user: AuthUser, id: string) {
    const budget = await this.prisma.budget.findFirst({ where: { id, userId: user.userId } });
    if (!budget) throw new NotFoundException('Presupuesto no encontrado');
    return budget;
  }

  // La categoría debe ser de gasto y propia o global.
  private async assertCategory(user: AuthUser, categoryId: string) {
    const cat = await this.prisma.category.findFirst({
      where: { id: categoryId, OR: [{ userId: user.userId }, { userId: null }] },
      select: { tipo: true },
    });
    if (!cat) throw new BadRequestException('Categoría inválida');
    if (cat.tipo !== 'GASTO') throw new BadRequestException('Solo se pueden presupuestar categorías de gasto');
  }
}
