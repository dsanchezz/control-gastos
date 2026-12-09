import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';

const user = { userId: 'u1', rol: 'USUARIO' as const };
const admin = { userId: 'a1', rol: 'ADMIN' as const };

function setup() {
  const prisma: any = {
    category: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'c1' }),
      update: vi.fn(),
      delete: vi.fn(),
    },
    transaction: { count: vi.fn().mockResolvedValue(0) },
    budget: { count: vi.fn().mockResolvedValue(0) },
  };
  return { prisma, service: new CategoriesService(prisma) };
}

describe('CategoriesService', () => {
  it('un USUARIO crea categorías propias y no puede crear globales', async () => {
    const { prisma, service } = setup();
    await service.create(user, { nombre: 'Cine', tipo: 'GASTO' });
    expect(prisma.category.create.mock.calls[0][0].data).toEqual({ nombre: 'Cine', tipo: 'GASTO', userId: 'u1' });
    await expect(service.create(user, { nombre: 'X', tipo: 'GASTO', global: true })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.category.create).toHaveBeenCalledTimes(1);
  });

  it('un ADMIN crea categorías globales (userId nulo) y valida duplicados solo entre globales', async () => {
    const { prisma, service } = setup();
    await service.create(admin, { nombre: 'Salud', tipo: 'GASTO', global: true });
    expect(prisma.category.findFirst.mock.calls[0][0].where).toEqual({ nombre: 'Salud', tipo: 'GASTO', userId: null });
    expect(prisma.category.create.mock.calls[0][0].data).toEqual({ nombre: 'Salud', tipo: 'GASTO', userId: null });
  });

  it('rechaza duplicados', async () => {
    const { prisma, service } = setup();
    prisma.category.findFirst.mockResolvedValue({ id: 'otra' });
    await expect(service.create(user, { nombre: 'Cine', tipo: 'GASTO' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('un USUARIO solo edita las propias; un ADMIN también las globales', async () => {
    const { prisma, service } = setup();
    await expect(service.update(user, 'g1', { nombre: 'Y' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.category.findFirst.mock.calls[0][0].where).toEqual({ id: 'g1', OR: [{ userId: 'u1' }] });

    prisma.category.findFirst.mockResolvedValue({ id: 'g1', userId: null });
    await service.update(admin, 'g1', { nombre: 'Y' });
    expect(prisma.category.findFirst.mock.calls[1][0].where).toEqual({
      id: 'g1',
      OR: [{ userId: 'a1' }, { userId: null }],
    });
    expect(prisma.category.update).toHaveBeenCalledWith({ where: { id: 'g1' }, data: { nombre: 'Y' } });
  });

  it('no borra categorías con movimientos o presupuestos', async () => {
    const { prisma, service } = setup();
    prisma.category.findFirst.mockResolvedValue({ id: 'c1' });
    prisma.transaction.count.mockResolvedValueOnce(2);
    await expect(service.remove(user, 'c1')).rejects.toBeInstanceOf(ConflictException);
    prisma.budget.count.mockResolvedValueOnce(1);
    await expect(service.remove(user, 'c1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.category.delete).not.toHaveBeenCalled();
    await service.remove(user, 'c1');
    expect(prisma.category.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
  });
});
