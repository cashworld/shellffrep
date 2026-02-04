
import { IsString, IsNotEmpty, IsNumber, IsEnum, IsOptional, Min, IsBoolean } from 'class-validator';

export class MintVaultDto {
  @IsNotEmpty()
  @IsString()
  albumId: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  quantity: number;

  @IsNotEmpty()
  @IsNumber()
  @Min(0.01)
  price: number;

  @IsNotEmpty()
  @IsString()
  currency: string; // 'USD', 'NGN', etc.

  @IsNotEmpty()
  @IsString()
  targetCountry: string; // 'GLOBAL' or ISO Code
}

export class PurchaseVaultDto {
  @IsNotEmpty()
  @IsString()
  listingId: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  quantity: number;
}

export class UpdateVaultConfigDto {
  @IsNotEmpty()
  @IsString()
  country: string;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  commissionPercent?: number;

  @IsOptional()
  @IsNumber()
  minPrice?: number;

  @IsOptional()
  @IsNumber()
  maxPrice?: number;
}
