import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import { CreateTransactionDto, QueryTransactionsDto, UpdateTransactionDto } from './dto/transaction.dto.js';

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  list(user: AuthUser, q: QueryTransactionsDto) {
    // userId SIEMPRE del token, nunca de la petición.
    return this.listScoped({ userId: user.userId }, q);
  }

  /** Listado paginado con filtros sobre un alcance arbitrario (p. ej. todos los usuarios, para ADMIN). */
  async listScoped(
    scope: Prisma.TransactionWhereInput,
    q: QueryTransactionsDto,
    include: Prisma.TransactionInclude = { category: true, account: true },
  ) {
    const where: Prisma.TransactionWhereInput = {
      ...scope,
      ...(q.tipo && { tipo: q.tipo }),
      ...(q.categoria && { categoryId: q.categoria }),
      ...((q.desde || q.hasta) && { fecha: { gte: q.desde, lte: q.hasta } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        orderBy: { fecha: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include,
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  async create(user: AuthUser, dto: CreateTransactionDto) {
    await this.assertRefs(user, dto.accountId, dto.categoryId);
    return this.prisma.transaction.create({ data: { ...dto, userId: user.userId } });
  }

  async update(user: AuthUser, id: string, dto: UpdateTransactionDto) {
    await this.findOwn(user, id);
    await this.assertRefs(user, dto.accountId, dto.categoryId);
    return this.prisma.transaction.update({ where: { id }, data: dto });
  }

  async remove(user: AuthUser, id: string) {
    await this.findOwn(user, id);
    await this.prisma.transaction.delete({ where: { id } });
  }

  private async findOwn(user: AuthUser, id: string) {
    const tx = await this.prisma.transaction.findFirst({ where: { id, userId: user.userId } });
    if (!tx) throw new NotFoundException('Movimiento no encontrado');
    return tx;
  }

  // La cuenta debe ser del usuario; la categoría propia o global.
  private async assertRefs(user: AuthUser, accountId?: string, categoryId?: string) {
    if (accountId && !(await this.prisma.account.findFirst({ where: { id: accountId, userId: user.userId } }))) {
      throw new BadRequestException('Cuenta inválida');
    }
    if (categoryId && !(await this.prisma.category.findFirst({ where: { id: categoryId, OR: [{ userId: user.userId }, { userId: null }] } }))) {
      throw new BadRequestException('Categoría inválida');
    }
  }
}
