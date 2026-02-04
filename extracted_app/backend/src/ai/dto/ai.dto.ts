
import { IsString, IsNotEmpty, MaxLength, MinLength, IsOptional, IsEnum, IsArray } from 'class-validator';

export class ChatDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(500)
  prompt: string;
}

export class ModerationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  description: string;
}

export class AnalyzeQualityDto {
  @IsOptional()
  @IsString()
  contentId?: string;

  @IsNotEmpty()
  @IsString()
  @IsEnum(['album', 'single', 'movie', 'audiobook', 'text'])
  type: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  genre?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subGenres?: string[];
  
  @IsOptional()
  @IsString()
  artistName?: string;
}
