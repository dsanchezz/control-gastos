import { AccountType } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateAccountDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsEnum(AccountType) tipo: AccountType;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) saldoInicial?: number;
}
