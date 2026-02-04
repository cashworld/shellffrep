
import { IsString, IsNotEmpty, IsEnum, IsOptional, ValidateNested, IsArray, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';

export enum NotificationType {
  INFO = 'info',
  SUCCESS = 'success',
  WARNING = 'warning',
  ALERT = 'alert',
  LIKE = 'LIKE',
  REPOST = 'REPOST',
  REPLY = 'REPLY',
  MENTION = 'MENTION',
  FOLLOW = 'FOLLOW',
  MINT = 'MINT',
  SYSTEM = 'SYSTEM'
}

export class NotificationActorDto {
  @IsNotEmpty()
  @IsString()
  id: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  avatar: string;
}

export class CreateNotificationDto {
  @IsNotEmpty()
  @IsString()
  userId: string;

  @IsNotEmpty()
  @IsEnum(NotificationType)
  type: NotificationType;

  @IsNotEmpty()
  @IsString()
  title: string; // Context, e.g., "liked your post"

  @IsNotEmpty()
  @IsString()
  message: string; // Content snippet

  @IsOptional()
  @IsString()
  targetId?: string; // ID of post/album

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NotificationActorDto)
  actors?: NotificationActorDto[];
}

export class PushSubscriptionKeysDto {
  @IsNotEmpty()
  @IsString()
  p256dh: string;

  @IsNotEmpty()
  @IsString()
  auth: string;
}

export class CreateSubscriptionDto {
  @IsNotEmpty()
  @IsString()
  endpoint: string;

  @IsOptional()
  @IsString()
  expirationTime?: string | null;

  @IsNotEmpty()
  @ValidateNested()
  @Type(() => PushSubscriptionKeysDto)
  keys: PushSubscriptionKeysDto;
}
