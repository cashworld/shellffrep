
import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum, ValidateNested, IsArray, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterAdvertiserDto {
  @IsNotEmpty()
  @IsString()
  businessName: string;

  @IsNotEmpty()
  @IsString()
  industry: string;

  @IsNotEmpty()
  @IsString()
  territory: string;

  @IsNotEmpty()
  @IsString()
  businessEmail: string;
}

export class BudgetDto {
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  total: number;

  @IsNotEmpty()
  @IsNumber()
  dailyCap: number;

  @IsNotEmpty()
  @IsNumber()
  bidAmount: number;

  @IsOptional()
  @IsString()
  settlementCurrency?: string;
  
  @IsOptional()
  @IsString()
  currency?: string; // e.g. USD, NGN

  @IsOptional()
  @IsString()
  isLocal?: boolean;
}

export class TargetingDto {
  @IsArray()
  @IsString({ each: true })
  locations: string[];

  @IsArray()
  @IsString({ each: true })
  genres: string[];
}

export class CreativeDto {
  @IsNotEmpty()
  @IsString()
  title: string;

  @IsNotEmpty()
  @IsString()
  assetUrl: string;

  @IsOptional()
  @IsString()
  clickUrl?: string;

  @IsOptional()
  @IsString()
  script?: string;

  @IsOptional()
  @IsString()
  promotedContentId?: string;

  @IsOptional()
  @IsNumber()
  clipStart?: number;

  @IsOptional()
  @IsNumber()
  clipEnd?: number;
}

export class CreateCampaignDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEnum(['AWARENESS', 'STREAMS', 'CONVERSIONS', 'YOUTUBE_VIEW'])
  objective: string;

  @IsNotEmpty()
  @IsString()
  format: string;
  
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @ValidateNested()
  @Type(() => BudgetDto)
  budget: BudgetDto;

  @ValidateNested({ each: true })
  @Type(() => TargetingDto)
  adSets: TargetingDto[]; 

  @ValidateNested({ each: true })
  @Type(() => CreativeDto)
  creatives: CreativeDto[];
}
