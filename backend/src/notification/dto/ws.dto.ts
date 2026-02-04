
import { IsString, IsNumber, IsBoolean, IsNotEmpty, IsObject } from 'class-validator';

export class JoinPartyDto {
  @IsNotEmpty()
  @IsString()
  partyId: string;
}

export class PartySyncDto {
  @IsNotEmpty()
  @IsString()
  partyId: string;

  @IsNumber()
  timestamp: number;

  @IsBoolean()
  isPlaying: boolean;

  @IsString()
  trackId: string;
}

export class PlaybackActivityDto {
  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @IsNotEmpty()
  @IsString()
  action: 'start';
}

export class ReactionSentDto {
  @IsNotEmpty()
  @IsString()
  trackId: string;

  @IsNotEmpty()
  @IsObject()
  reaction: any;
}

export class TrackRoomDto {
  @IsNotEmpty()
  @IsString()
  trackId: string;
}
