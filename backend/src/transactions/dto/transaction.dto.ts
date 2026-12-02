import { PartialType } from '@nestjs/swagger';
import { TxType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateTransactionDto {
  @IsUUID() accountId: string;
  @IsUUID() categoryId: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive({ message: 'El monto debe ser mayor a 0' })
  @Max(9_999_999_999.99)
  monto: number;
  @IsEnum(TxType) tipo: TxType;
  @Type(() => Date) @IsDate({ message: 'La fecha no es válida' }) fecha: Date;
  @IsOptional() @IsString() nota?: string;
}

export class UpdateTransactionDto extends PartialType(CreateTransactionDto) {}

export class QueryTransactionsDto {
  @IsOptional() @Type(() => Date) @IsDate() desde?: Date;
  @IsOptional() @Type(() => Date) @IsDate() hasta?: Date;
  @IsOptional() @IsUUID() categoria?: string;
  @IsOptional() @IsEnum(TxType) tipo?: TxType;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 20;
}
