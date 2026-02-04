
import { IsEmail, IsNotEmpty, IsString, MinLength, IsOptional, IsEnum, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  password: string;
}

export class RegisterDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(6)
  @MaxLength(100)
  password: string;

  @IsOptional()
  @IsEnum(['listener', 'creator'])
  role?: 'listener' | 'creator';

  @IsOptional()
  @IsString()
  @MaxLength(30)
  handle?: string; // Optional manual handle

  @IsOptional()
  @IsString()
  captchaToken?: string;
}

export class UpgradeDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  artistName: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  handle?: string;
}

export class StepUpDto {
  @IsNotEmpty()
  @IsString()
  password: string;
}
