import { PartialType } from '@nestjs/swagger';
import { TxType } from '@prisma/client';
import { IsEnum, IsHexColor, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCategoryDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsEnum(TxType) tipo: TxType;
  @IsOptional() @IsHexColor() color?: string;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}
