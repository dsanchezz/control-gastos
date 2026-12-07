import { TxType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

export class SummaryQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(12) mes?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) anio?: number;
}

/** Tendencia de los últimos `meses` meses que terminan en mes/anio (por defecto, el mes actual). */
export class TrendQueryDto extends SummaryQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) meses: number = 6;
}

export class ByCategoryQueryDto extends SummaryQueryDto {
  @IsOptional() @IsEnum(TxType) tipo: TxType = TxType.GASTO;
}
