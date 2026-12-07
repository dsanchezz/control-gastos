import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { QueryTransactionsDto } from '../../transactions/dto/transaction.dto.js';

export class QueryUsersDto {
  /** Busca por nombre o email (contiene, sin distinguir mayúsculas). */
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 20;
}

export class UpdateRoleDto {
  @IsEnum(Role, { message: 'El rol debe ser ADMIN o USUARIO' }) rol: Role;
}

export class UpdateStatusDto {
  @IsBoolean({ message: 'activo debe ser true o false' }) activo: boolean;
}

export class AdminTransactionsQueryDto extends QueryTransactionsDto {
  /** Opcional: limita el listado a un usuario. */
  @IsOptional() @IsUUID() userId?: string;
}
