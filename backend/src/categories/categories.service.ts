import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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

  async create(user: AuthUser, dto: CreateCategoryDto) {
    const dup = await this.prisma.category.findFirst({
      where: { nombre: dto.nombre, tipo: dto.tipo, OR: [{ userId: user.userId }, { userId: null }] },
    });
    if (dup) throw new ConflictException('Ya existe una categoría con ese nombre');
    return this.prisma.category.create({ data: { ...dto, userId: user.userId } });
  }

  // Solo se pueden modificar las propias; las globales las gestiona el ADMIN (etapa 4).
  async update(user: AuthUser, id: string, dto: UpdateCategoryDto) {
    await this.findOwn(user, id);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(user: AuthUser, id: string) {
    await this.findOwn(user, id);
    const usos = await this.prisma.transaction.count({ where: { categoryId: id } });
    if (usos > 0) throw new ConflictException('La categoría tiene movimientos asociados');
    await this.prisma.category.delete({ where: { id } });
  }

  private async findOwn(user: AuthUser, id: string) {
    const cat = await this.prisma.category.findFirst({ where: { id, userId: user.userId } });
    if (!cat) throw new NotFoundException('Categoría no encontrada');
    return cat;
  }
}
