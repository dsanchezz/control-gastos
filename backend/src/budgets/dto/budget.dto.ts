import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsPositive, IsUUID, Max, Min } from 'class-validator';

export class CreateBudgetDto {
  @IsUUID() categoryId: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(12) mes: number;
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) anio: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive({ message: 'El límite debe ser mayor a 0' })
  @Max(9_999_999_999.99)
  limite: number;
}

/** Solo se edita el límite; categoría y mes forman la clave del presupuesto. */
export class UpdateBudgetDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive({ message: 'El límite debe ser mayor a 0' })
  @Max(9_999_999_999.99)
  limite: number;
}
