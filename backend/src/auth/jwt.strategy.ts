import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from './decorators/current-user.decorator.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: string; rol: 'ADMIN' | 'USUARIO' }): Promise<AuthUser> {
    // Verifica que el usuario siga activo (permite dar de baja con efecto inmediato).
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, rol: true, activo: true },
    });
    if (!user || !user.activo) throw new UnauthorizedException();
    return { userId: user.id, rol: user.rol };
  }
}
