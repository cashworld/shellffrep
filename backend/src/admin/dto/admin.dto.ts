

import { IsString, IsEnum, IsNotEmpty, IsNumber, IsBoolean, IsOptional, ValidateNested, IsPositive, IsArray, IsObject, MinLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export type RevenueType = 'market_revenue' | 'shield_revenue' | 'publishing' | 'barcode' | 'in_live_commission' | 'virtual_stream_commission' | 'shop_commission';

export enum AlbumStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class UpdateAlbumStatusDto {
  @IsNotEmpty()
  @IsEnum(AlbumStatus)
  status: AlbumStatus;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class UpdateUserStatusDto {
  @IsNotEmpty()
  @IsBoolean()
  isBanned: boolean;
}

export class UpdateUserRoleDto {
    @IsNotEmpty()
    @IsEnum(['listener', 'creator', 'shop'])
    role: 'listener' | 'creator' | 'shop';
}

export class S2EConfigDto {
  @IsBoolean()
  enabled: boolean;

  @IsNumber()
  ratePerStream: number;

  @IsNumber()
  dailyCap: number;

  @IsOptional()
  @IsNumber()
  albumFee?: number;

  @IsOptional()
  @IsNumber()
  singleFee?: number;

  @IsOptional()
  @IsNumber()
  audiobookFee?: number;

  @IsOptional()
  @IsNumber()
  movieFee?: number;
}

export class UsdS2EConfigDto {
    @IsNumber()
    minutesPerUsd: number;

    @IsOptional()
    splits: { creator: number; listener: number; admin: number };

    @IsOptional()
    @IsNumber()
    shieldPrice?: number;

    @IsOptional()
    @IsNumber()
    shieldDurationHours?: number;

    @IsOptional()
    @IsNumber()
    shieldCashbackPercent?: number;

    @IsOptional()
    @IsNumber()
    dayPassPrice?: number;

    @IsOptional()
    @IsNumber()
    incubatorSplitPercent?: number; // 70/30 (default 30)
}

export class FeatureFlagsDto {
  @IsBoolean()
  registration: boolean;

  @IsBoolean()
  s2e: boolean;

  @IsBoolean()
  album_uploads: boolean;
  
  @IsOptional()
  @IsBoolean()
  require_ad_review?: boolean;

  @IsOptional()
  @IsBoolean()
  feed?: boolean;
}

export class CodeConfigDto {
  @IsString()
  permittedChars: string;
}

export class AntiFraudConfigDto {
    @IsNumber()
    minStreamDuration: number;

    @IsNumber()
    maxSameTrackVelocity: number;

    @IsNumber()
    maxConcurrentStreams: number;

    @IsOptional()
    @IsArray()
    blockedIps?: string[];
    
    @IsOptional()
    @IsNumber()
    botChallengeThreshold?: number;

    @IsOptional()
    @IsNumber()
    entropyThreshold?: number;

    @IsOptional()
    @IsNumber()
    proofIntervalMinutes?: number;
}

export class WithdrawalConfigDto {
    @IsNumber()
    unverifiedLimit: number;

    @IsNumber()
    verifiedLimit: number;

    @IsNumber()
    minWithdrawal: number;
}

export class TokenomicsConfigDto {
    @IsBoolean()
    buybackEnabled: boolean;

    @IsNumber()
    buybackPercent: number;

    @IsString()
    burnSchedule: 'daily' | 'weekly';
}

export class ShcSplitsDto {
    @IsNumber()
    listener: number;
    @IsNumber()
    creator: number;
    @IsNumber()
    admin: number;
}

export class ShcConfigDto {
    @IsBoolean()
    enabled: boolean;
    
    @IsNumber()
    dailyPool: number;
    
    @ValidateNested()
    @Type(() => ShcSplitsDto)
    splits: ShcSplitsDto;
}

export class ReactionCostDto {
    @IsNumber()
    standard: number;
    @IsNumber()
    premium: number;
}

export class SocialConfigDto {
    @IsBoolean()
    globalFeedEnabled: boolean;

    @IsBoolean()
    allowComments: boolean;

    @IsBoolean()
    allowReactions: boolean;

    @ValidateNested()
    @Type(() => ReactionCostDto)
    reactionCosts: ReactionCostDto;

    @IsString()
    contentModerationLevel: string;

    @IsOptional()
    @IsNumber()
    patronCharacterLimit?: number;

    @IsOptional()
    @IsNumber()
    standardCharacterLimit?: number;

    @IsOptional()
    @IsBoolean()
    allowAutoFeed?: boolean;

    @IsOptional()
    @IsNumber()
    adFrequency?: number;
}

export class AdsConfigDto {
    @IsBoolean()
    enabled: boolean;

    @IsOptional()
    @IsString()
    publisherId?: string;

    @IsOptional()
    @IsString()
    adUnitPathAudio?: string;

    @IsOptional()
    @IsString()
    adUnitPathDisplay?: string;

    @IsOptional()
    @IsString()
    vastTagUrl?: string; // Fallback manual entry
}

export class TippingConfigDto {
    @IsBoolean()
    enabled: boolean;

    @IsBoolean()
    allowShc: boolean;

    @IsBoolean()
    allowFiat: boolean;

    @IsBoolean()
    allowCrossBorder: boolean;

    @IsNumber()
    fiatFeePercent: number;
}

export class EmailConfigDto {
    @IsString()
    @IsOptional()
    smtpHost: string;

    @IsNumber()
    @IsOptional()
    smtpPort: number;

    @IsString()
    @IsOptional()
    smtpUser: string;

    @IsString()
    @IsOptional()
    smtpPass: string;

    @IsString()
    @IsOptional()
    fromEmail: string;

    @IsBoolean()
    @IsOptional()
    secure: boolean;
}

export class GhostConfigDto {
    @IsNumber()
    @IsOptional()
    maxPerUser: number;

    @IsBoolean()
    @IsOptional()
    allowGhostComments: boolean;
}

// --- AI INTELLIGENCE DTOs ---

export class AiKycConfigDto {
    @IsNumber()
    minFaceMatchScore: number;
    @IsBoolean()
    requireLiveness: boolean;
    @IsBoolean()
    allowPaperIds: boolean;
    @IsNumber()
    minOcrConfidence: number;
}

export class AiSystemConfigDto {
    @IsOptional() @IsObject() playbackIntegrity?: any;
    @IsOptional() @IsObject() contentQuality?: any;
    @IsOptional() @IsObject() creatorAuthenticity?: any;
    @IsOptional() @IsObject() listenerBehavior?: any;
    @IsOptional() @IsObject() crossFormat?: any;
    @IsOptional() @IsObject() releaseTiming?: any;
    @IsOptional() @IsObject() contentLifecycle?: any;
    @IsOptional() @IsObject() fraudRisk?: any;
    @IsOptional() @IsObject() audiobookAttention?: any;
    @IsOptional() @IsObject() videoEngagement?: any;
    @IsOptional() @IsObject() contextAware?: any;
    @IsOptional() @IsObject() communityHealth?: any;
    @IsOptional() @IsObject() shellffReplay?: any;
    @IsOptional() @IsObject() externalAudio?: any;
    @IsOptional() @IsObject() playlistIntelligence?: any;
    @IsOptional() @IsObject() analyticsIntelligence?: any;
    
    @IsOptional()
    @ValidateNested()
    @Type(() => AiKycConfigDto)
    kycVision?: AiKycConfigDto;
}

export class AdShieldTierDto {
    @IsNumber()
    points: number;
    @IsNumber()
    skips: number;
}

export class PointWeightsDto {
    @IsNumber() single: number;
    @IsNumber() album: number;
    @IsNumber() audiobook: number;
    @IsNumber() movie: number;
}

export class PatronConfigDto {
    @IsBoolean()
    enabled: boolean;

    @IsNumber()
    pointThreshold: number;

    @IsNumber()
    cycleDurationDays: number;

    @IsNumber()
    gracePeriodHours: number;

    @ValidateNested()
    @Type(() => PointWeightsDto)
    pointWeights: PointWeightsDto;

    @IsOptional() @IsString()
    spotlightContentId?: string;

    @ValidateNested({ each: true })
    @Type(() => AdShieldTierDto)
    adShieldTiers: AdShieldTierDto[];

    @IsNumber()
    ticketCashbackPercent: number;

    @IsOptional()
    @IsEnum(['ALL_REWARDS', 'USD_ONLY', 'SHC_ONLY', 'NONE'])
    earningModePenalty?: 'ALL_REWARDS' | 'USD_ONLY' | 'SHC_ONLY' | 'NONE';

    @IsOptional()
    @IsNumber()
    globalDayPassPrice?: number;

    @IsOptional()
    @IsBoolean()
    adGateEnabled?: boolean;

    @IsOptional()
    @IsNumber()
    adGateDurationMinutes?: number;
}

export class SpendOptionDto {
    @IsNotEmpty() @IsString() id: string;
    @IsNotEmpty() @IsString() label: string;
    @IsNotEmpty() @IsNumber() cost: number;
    @IsNotEmpty() @IsEnum(['BOOST', 'AD_FREE', 'BADGE']) type: 'BOOST' | 'AD_FREE' | 'BADGE';
    @IsOptional() @IsNumber() duration?: number;
    @IsOptional() @IsString() icon?: string;
}

export class UpdateSystemConfigDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => S2EConfigDto)
  s2eConfig?: S2EConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UsdS2EConfigDto)
  usdS2eConfig?: UsdS2EConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => FeatureFlagsDto)
  featureFlags?: FeatureFlagsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CodeConfigDto)
  codeConfig?: CodeConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AntiFraudConfigDto)
  antiFraudConfig?: AntiFraudConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => WithdrawalConfigDto)
  withdrawalConfig?: WithdrawalConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => TokenomicsConfigDto)
  tokenomicsConfig?: TokenomicsConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ShcConfigDto)
  shcConfig?: ShcConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialConfigDto)
  socialConfig?: SocialConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AdsConfigDto)
  adsConfig?: AdsConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => TippingConfigDto)
  tippingConfig?: TippingConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EmailConfigDto)
  emailConfig?: EmailConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => GhostConfigDto)
  ghostConfig?: GhostConfigDto;
  
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SpendOptionDto)
  spendConfig?: SpendOptionDto[];

  @IsOptional()
  @IsNumber()
  projectedExchangeRate?: number;
}

export class CreateVoucherDto {
  @IsNotEmpty()
  @IsNumber()
  @IsPositive()
  amount: number;

  @IsNotEmpty()
  @IsEnum(['USD', 'SHC'])
  currency: string;
}

export class DistributePoolDto {
    @IsNotEmpty()
    @IsString()
    countryCode: string;
}

export class CreateTerritoryDto {
    @IsNotEmpty()
    @IsString()
    country: string;

    @IsNotEmpty()
    @IsString()
    code: string;

    @IsNotEmpty()
    @IsString()
    currency: string;

    @IsNotEmpty()
    @IsNumber()
    entryFee: number;
}

export class AdReviewDto {
    @IsNotEmpty()
    @IsString()
    campaignId: string;

    @IsNotEmpty()
    @IsEnum(['active', 'rejected'])
    status: 'active' | 'rejected';
}

export class TakedownContentDto {
    @IsNotEmpty()
    @IsString()
    targetId: string; // Album ID

    @IsNotEmpty()
    @IsString()
    reason: string;
}

// --- NEW DTOs FOR HARDENING ---

export class CreateTaxonomyDto {
    @IsNotEmpty()
    @IsString()
    label: string;

    @IsNotEmpty()
    @IsEnum(['MUSIC', 'MOVIE', 'AUDIOBOOK'])
    category: 'MUSIC' | 'MOVIE' | 'AUDIOBOOK';

    @IsOptional()
    @IsString()
    parentId?: string;

    @IsOptional()
    @IsString()
    theme?: string;

    @IsOptional()
    @IsBoolean()
    isFeatured?: boolean;
}

export class UpdateTaxonomyStatusDto {
    @IsNotEmpty()
    @IsBoolean()
    isEnabled: boolean;
}

export class CreateManagerDto {
    @IsNotEmpty()
    @IsString()
    name: string;

    @IsNotEmpty()
    @IsString()
    email: string;

    @IsNotEmpty()
    @IsString()
    @MinLength(6)
    password: string;
}

export class ResetPasswordDto {
    @IsNotEmpty()
    @IsString()
    @MinLength(6)
    newPassword: string;
}

export class ResolveReportDto {
    @IsNotEmpty()
    @IsEnum(['DISMISS', 'DELETE_CONTENT', 'BAN_USER'])
    action: 'DISMISS' | 'DELETE_CONTENT' | 'BAN_USER';
}

export class AdjustRevenueDto {
    @IsNotEmpty()
    @IsString()
    region: string;

    @IsNotEmpty()
    @IsNumber()
    amount: number;

    @IsNotEmpty()
    @IsEnum(['RESET', 'DEDUCT', 'EDIT'])
    action: 'RESET' | 'DEDUCT' | 'EDIT';
}

// --- New DTOs for Phase 2 ---

export class MassFreezeDto {
    @IsNotEmpty()
    @IsString()
    anchor: string;

    @IsNotEmpty()
    @IsString()
    reason: string;
}

export class SeizeAssetsDto {
    @IsNotEmpty()
    @IsString()
    userId: string;
    
    @IsNotEmpty()
    @IsString()
    reason: string;
}
