import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/decorators/current-user.decorator.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  // Propias + globales (userId nulo).
  list(user: AuthUser) {
    return this.prisma.category.findMany({
      where: { OR: [{ userId: user.userId }, { userId: null }] },
      orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }],
    });
  }

  async create(user: AuthUser, { global, ...dto }: CreateCategoryDto) {
    if (global && user.rol !== 'ADMIN') {
      throw new ForbiddenException('Solo un administrador puede crear categorías globales');
    }
    // Una propia no puede repetir nombre con otra propia ni con una global; una global, con otra global.
    const scope: Prisma.CategoryWhereInput = global
      ? { userId: null }
      : { OR: [{ userId: user.userId }, { userId: null }] };
    const dup = await this.prisma.category.findFirst({ where: { nombre: dto.nombre, tipo: dto.tipo, ...scope } });
    if (dup) throw new ConflictException('Ya existe una categoría con ese nombre');
    return this.prisma.category.create({ data: { ...dto, userId: global ? null : user.userId } });
  }

  // USUARIO modifica solo las propias; ADMIN además las globales.
  async update(user: AuthUser, id: string, dto: UpdateCategoryDto) {
    await this.findEditable(user, id);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(user: AuthUser, id: string) {
    await this.findEditable(user, id);
    const [movimientos, presupuestos] = await Promise.all([
      this.prisma.transaction.count({ where: { categoryId: id } }),
      this.prisma.budget.count({ where: { categoryId: id } }),
    ]);
    if (movimientos > 0) throw new ConflictException('La categoría tiene movimientos asociados');
    if (presupuestos > 0) throw new ConflictException('La categoría tiene presupuestos asociados');
    await this.prisma.category.delete({ where: { id } });
  }

  private async findEditable(user: AuthUser, id: string) {
    const owners: Prisma.CategoryWhereInput[] = [{ userId: user.userId }];
    if (user.rol === 'ADMIN') owners.push({ userId: null });
    const cat = await this.prisma.category.findFirst({ where: { id, OR: owners } });
    if (!cat) throw new NotFoundException('Categoría no encontrada');
    return cat;
  }
}
