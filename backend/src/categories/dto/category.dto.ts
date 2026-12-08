import { OmitType, PartialType } from '@nestjs/swagger';
import { TxType } from '@prisma/client';
import { IsBoolean, IsEnum, IsHexColor, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCategoryDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsEnum(TxType) tipo: TxType;
  @IsOptional() @IsHexColor() color?: string;
  /** Solo ADMIN: crea una categoría global, visible para todos los usuarios. */
  @IsOptional() @IsBoolean() global?: boolean;
}

/** El alcance (propia o global) no cambia después de crear la categoría. */
export class UpdateCategoryDto extends PartialType(OmitType(CreateCategoryDto, ['global'] as const)) {}
