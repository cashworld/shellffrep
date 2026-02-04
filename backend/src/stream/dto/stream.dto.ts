
import { IsString, IsNotEmpty, IsEnum, IsNumber, IsOptional, IsBoolean } from 'class-validator';

export enum StreamEventType {
  START = 'start',
  HEARTBEAT = 'heartbeat',
  END = 'end',
}

export class TrackStreamDto {
  @IsNotEmpty()
  @IsString()
  trackId: string;

  @IsNotEmpty()
  @IsEnum(StreamEventType)
  event: StreamEventType;

  @IsOptional()
  @IsNumber()
  duration?: number; // Duration played in seconds so far
  
  @IsOptional()
  @IsString()
  partyId?: string; // For Party Mode Anti-Fraud whitelist
}

export class CreateReactionDto {
    @IsNotEmpty()
    @IsString()
    trackId: string;

    @IsNotEmpty()
    @IsString()
    emoji: string;

    @IsNotEmpty()
    @IsNumber()
    timestamp: number;

    @IsOptional()
    @IsBoolean()
    isPremium?: boolean;
}

export class PartyActionDto {
    @IsNotEmpty()
    @IsString()
    action: 'CREATE' | 'JOIN' | 'SYNC' | 'LEAVE';
    
    @IsOptional()
    @IsString()
    partyId?: string;

    @IsOptional()
    @IsString()
    trackId?: string;

    @IsOptional()
    @IsNumber()
    timestamp?: number;

    @IsOptional()
    @IsBoolean()
    isPlaying?: boolean;
}
