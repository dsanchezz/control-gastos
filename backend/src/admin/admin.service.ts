import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, TxType } from '@prisma/client';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SummaryQueryDto } from '../summary/dto/summary.dto.js';
import { SummaryService } from '../summary/summary.service.js';
import { TransactionsService } from '../transactions/transactions.service.js';
import type { AdminTransactionsQueryDto, QueryUsersDto } from './dto/admin.dto.js';

/** Campos públicos de un usuario: nunca se expone passwordHash. */
const USER_SELECT = {
  id: true,
  nombre: true,
  email: true,
  rol: true,
  activo: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private transactions: TransactionsService,
    private summary: SummaryService,
  ) {}

  async listUsers(q: QueryUsersDto) {
    const where: Prisma.UserWhereInput = q.q
      ? {
          OR: [
            { nombre: { contains: q.q, mode: 'insensitive' } },
            { email: { contains: q.q, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        select: { ...USER_SELECT, _count: { select: { transactions: true } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: items.map(({ _count, ...u }) => ({ ...u, movimientos: _count.transactions })),
      total,
      page: q.page,
      limit: q.limit,
    };
  }

  async updateRole(admin: AuthUser, id: string, rol: Role) {
    if (id === admin.userId && rol !== 'ADMIN') {
      throw new BadRequestException('No puedes quitarte el rol de administrador');
    }
    await this.findUser(id);
    // El cambio aplica de inmediato: JwtStrategy relee el rol de la BD en cada petición.
    return this.prisma.user.update({ where: { id }, data: { rol }, select: USER_SELECT });
  }

  async updateStatus(admin: AuthUser, id: string, activo: boolean) {
    if (id === admin.userId && !activo) {
      throw new BadRequestException('No puedes desactivar tu propia cuenta');
    }
    await this.findUser(id);
    return this.prisma.user.update({ where: { id }, data: { activo }, select: USER_SELECT });
  }

  listTransactions(q: AdminTransactionsQueryDto) {
    return this.transactions.listScoped(q.userId ? { userId: q.userId } : {}, q, {
      category: true,
      account: true,
      user: { select: { id: true, nombre: true, email: true } },
    });
  }

  async globalSummary(q: SummaryQueryDto) {
    const [mensual, porCategoria, totalUsuarios, activos] = await Promise.all([
      this.summary.monthlyScoped({}, q),
      this.summary.byCategoryScoped({}, { ...q, tipo: TxType.GASTO }),
      this.prisma.user.count(),
      this.prisma.user.count({ where: { activo: true } }),
    ]);
    return {
      ...mensual,
      usuarios: { total: totalUsuarios, activos },
      gastoPorCategoria: porCategoria.items,
    };
  }

  private async findUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }
}
