import { ConflictException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';

function setup() {
  const prisma: any = { user: { findUnique: vi.fn(), create: vi.fn() } };
  const jwt: any = { sign: vi.fn().mockReturnValue('tok') };
  return { prisma, jwt, service: new AuthService(prisma, jwt) };
}

describe('AuthService', () => {
  it('register falla si el email existe', async () => {
    const { prisma, service } = setup();
    prisma.user.findUnique.mockResolvedValue({ id: '1' });
    await expect(service.register({ nombre: 'a', email: 'a@a.com', password: 'Password1' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('register crea siempre rol USUARIO con hash', async () => {
    const { prisma, service } = setup();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }: any) => ({ id: '1', nombre: data.nombre, email: data.email, rol: 'USUARIO' }));
    const res = await service.register({ nombre: 'a', email: 'A@a.com', password: 'Password1' });
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.rol).toBeUndefined();
    expect(data.passwordHash).not.toBe('Password1');
    expect(data.email).toBe('a@a.com');
    expect(res.accessToken).toBe('tok');
  });

  it('login rechaza contraseña incorrecta y usuarios inactivos', async () => {
    const { prisma, service } = setup();
    const passwordHash = await bcrypt.hash('Correcta123', 4);
    prisma.user.findUnique.mockResolvedValue({ id: '1', passwordHash, activo: true, rol: 'USUARIO' });
    await expect(service.login({ email: 'a@a.com', password: 'mala' })).rejects.toBeInstanceOf(UnauthorizedException);
    prisma.user.findUnique.mockResolvedValue({ id: '1', passwordHash, activo: false, rol: 'USUARIO' });
    await expect(service.login({ email: 'a@a.com', password: 'Correcta123' })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('login correcto devuelve token con el rol', async () => {
    const { prisma, jwt, service } = setup();
    const passwordHash = await bcrypt.hash('Correcta123', 4);
    prisma.user.findUnique.mockResolvedValue({ id: '1', nombre: 'a', email: 'a@a.com', passwordHash, activo: true, rol: 'ADMIN' });
    await service.login({ email: 'a@a.com', password: 'Correcta123' });
    expect(jwt.sign).toHaveBeenCalledWith({ sub: '1', rol: 'ADMIN' });
  });
});
