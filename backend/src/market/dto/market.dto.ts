import { IsString, IsNotEmpty, IsEnum, IsNumber, IsOptional, Min, IsBoolean, ValidateNested, IsArray, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseItemDto {
    @IsNotEmpty()
    @IsString()
    itemId: string;

    @IsNotEmpty()
    @IsString()
    useCurrency: string; // e.g., 'USD', 'NGN'
}

export class CreateMarketItemDto {
    @IsNotEmpty()
    @IsString()
    name: string;

    @IsNotEmpty()
    @IsString()
    description: string;

    @IsNotEmpty()
    @IsEnum(['utility', 'booster', 'collection', 'cosmetic'])
    category: string;

    @IsNotEmpty()
    @IsEnum(['chrono_shield', 'skip_fuel', 'mining_boost', 'cinema_lens', 'emblem', 'stream_freeze', 'golden_record'])
    type: string;

    @IsOptional()
    @IsString()
    icon?: string;

    @IsOptional()
    @IsString()
    imageUrl?: string;

    @IsNotEmpty()
    @IsNumber()
    basePrice: number;

    @IsNotEmpty()
    @IsString()
    baseCurrency: string;

    @IsOptional()
    @IsNumber()
    durationHours?: number;

    @IsOptional()
    @IsNumber()
    multiplier?: number;

    @IsOptional()
    regionalOverrides?: any;
}

export class ProposeVentureDto {
    @IsNotEmpty()
    @IsString()
    title: string;

    @IsNotEmpty()
    @IsString()
    description: string;

    @IsNotEmpty()
    @IsEnum(['ALBUM', 'SINGLE', 'MOVIE'])
    type: string;

    @IsNotEmpty()
    @IsString()
    coverArt: string;

    @IsNotEmpty()
    @IsNumber()
    fundingGoal: number;

    @IsNotEmpty()
    @IsNumber()
    keyPrice: number;

    @IsNotEmpty()
    @IsNumber()
    totalKeys: number;

    @IsOptional()
    @IsString()
    baseCurrency?: string;

    @IsOptional()
    @IsBoolean()
    forceLocalCurrency?: boolean;

    @IsOptional()
    @IsBoolean()
    allowMultipleKeys?: boolean;

    @IsOptional()
    @IsNumber()
    maxKeysPerUser?: number;

    @IsOptional()
    @IsObject()
    presentationMedia?: any;

    @IsOptional()
    @IsString()
    scope?: 'PROJECT' | 'CREATOR';

    @IsOptional()
    @IsObject()
    incomeConfig?: any;
}

export class AdminUpdateVentureDetailsDto {
    @IsOptional()
    @IsString()
    title?: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsOptional()
    @IsString()
    roiProjection?: string;

    @IsOptional()
    @IsString()
    targetDemographics?: string;

    @IsOptional()
    @IsBoolean()
    allowMultipleKeys?: boolean;

    @IsOptional()
    @IsNumber()
    maxKeysPerUser?: number;
}

export class DistributeTreasuryDto {
    @IsNotEmpty()
    @IsString()
    currency: string;
}
