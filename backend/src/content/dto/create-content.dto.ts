
import { IsString, IsNotEmpty, IsOptional, IsNumber, IsArray, ValidateNested, IsEnum, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class ContributorDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  sci?: string; // Shellff Creator ID

  @IsString()
  role: string;

  @IsNumber()
  share: number; // Percentage
}

export class CreateTrackDto {
  @IsNotEmpty()
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  artistName?: string;

  @IsOptional()
  @IsString()
  audioUrl?: string;

  @IsNotEmpty()
  @IsNumber()
  duration: number;

  @IsOptional()
  @IsString()
  genre?: string;
  
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subGenres?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContributorDto)
  customSplits?: ContributorDto[];
}

export class CreateAlbumDto {
  @IsNotEmpty()
  @IsEnum(['ALBUM', 'SINGLE', 'AUDIOBOOK', 'MOVIE'])
  type: 'ALBUM' | 'SINGLE' | 'AUDIOBOOK' | 'MOVIE';

  @IsNotEmpty()
  @IsString()
  title: string;

  @IsNotEmpty()
  @IsString()
  artistName: string; // Author, Director, or Artist

  @IsOptional()
  @IsString()
  description?: string;

  @IsNotEmpty()
  @IsString()
  genre: string;
  
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subGenres?: string[];

  @IsOptional()
  @IsString()
  coverArt?: string;

  @IsOptional()
  @IsString()
  price?: string;

  @IsOptional()
  @IsObject()
  printAssets?: any; // { front: string, back?: string }

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTrackDto)
  tracks?: CreateTrackDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContributorDto)
  royaltySplits?: ContributorDto[];

  // Movie Specific
  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsString()
  bonusVideoUrl?: string;

  @IsOptional()
  @IsString()
  videoSource?: 'youtube' | 'native';

  // Audiobook Specific
  @IsOptional()
  @IsString()
  narrator?: string;

  // Market Selection (New)
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetPools?: string[]; // e.g. ['GL', 'NG']
}

export class GenerateCodesDto {
    @IsNotEmpty()
    @IsString()
    albumId: string;

    @IsNotEmpty()
    @IsNumber()
    quantity: number;
}
