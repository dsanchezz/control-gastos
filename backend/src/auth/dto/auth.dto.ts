import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsEmail({}, { message: 'El email no es válido' }) email: string;
  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'El email no es válido' }) email: string;
  @IsString() @IsNotEmpty() password: string;
}
