
import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray } from 'class-validator';

export class CreatePlaylistDto {
  @IsNotEmpty()
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;
  
  @IsOptional()
  @IsString()
  coverArt?: string;

  @IsOptional()
  @IsArray()
  trackIds?: string[];
}

export class AddTrackDto {
  @IsNotEmpty()
  @IsString()
  trackId: string;
}

export enum LikeType {
  TRACK = 'TRACK',
  ALBUM = 'ALBUM',
}

export class ToggleLikeDto {
  @IsNotEmpty()
  @IsString()
  targetId: string;

  @IsNotEmpty()
  @IsEnum(LikeType)
  type: LikeType;
}

export class AddHistoryDto {
  @IsNotEmpty()
  @IsString()
  trackId: string;
}
