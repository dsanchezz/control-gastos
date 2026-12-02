import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto, RegisterDto } from './dto/auth.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('El email ya está registrado');
    }
    const user = await this.prisma.user.create({
      data: {
        nombre: dto.nombre,
        email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        // El rol nunca viene del cliente: siempre USUARIO.
        accounts: { create: { nombre: 'Efectivo', tipo: 'EFECTIVO' } },
      },
    });
    return this.issue(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    const ok = user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !ok || !user.activo) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return this.issue(user);
  }

  private issue(user: { id: string; nombre: string; email: string; rol: string }) {
    return {
      accessToken: this.jwt.sign({ sub: user.id, rol: user.rol }),
      user: { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol },
    };
  }
}
