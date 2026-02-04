


import { IsString, IsNotEmpty, IsOptional, IsEnum, ValidateNested, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class GatingDto {
    @IsNotEmpty()
    @IsEnum(['KEY', 'TOKEN', 'PATRON'])
    type: 'KEY' | 'TOKEN' | 'PATRON';

    @IsNotEmpty()
    @IsString()
    name: string;

    @IsOptional()
    @IsNumber()
    amount?: number;

    @IsOptional()
    @IsString()
    ventureId?: string;
}

export class CreatePostDto {
  @IsNotEmpty()
  @IsString()
  content: string;

  @IsOptional()
  @IsString()
  mediaId?: string;

  @IsOptional()
  @IsEnum(['TRACK', 'ALBUM', 'VIDEO', 'MOVIE'])
  mediaType?: 'TRACK' | 'ALBUM' | 'VIDEO' | 'MOVIE';

  @IsOptional()
  @IsString()
  replyToId?: string; // ID of the post being replied to

  @IsOptional()
  @ValidateNested()
  @Type(() => GatingDto)
  gating?: GatingDto;

  @IsOptional()
  @IsString()
  ghostIdentityId?: string; // Optional: Post as a specific ghost persona
}

export class RepostDto {
    @IsNotEmpty()
    @IsString()
    referenceId: string;

    @IsOptional()
    @IsString()
    content?: string; // If present, it's a Quote
}

export class SocialSearchDto {
    @IsNotEmpty()
    @IsString()
    query: string;
}
