import { IsNumber, IsPositive, IsString, IsEnum, IsNotEmpty, IsOptional, IsBoolean, Min, Max, IsObject, registerDecorator, ValidationOptions, ValidationArguments, MinLength } from 'class-validator';
import { PublicKey } from '@solana/web3.js';

// Custom Validator for Solana Address
export function IsSolanaAddress(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isSolanaAddress',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          try {
            new PublicKey(value);
            return true;
          } catch {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} must be a valid Solana public key (base58)`;
        },
      },
    });
  };
}

export class DepositDto {
  @IsNumber()
  @IsPositive()
  @Max(1000000)
  amount: number;

  @IsString()
  @IsEnum(['USD', 'SHC', 'SOL', 'USDT', 'NGN', 'GHS', 'GBP', 'EUR'])
  currency: string;

  @IsString()
  paymentProvider: string; // e.g., 'stripe', 'solana', 'paystack', 'crypto'

  @IsOptional()
  @IsString()
  network?: string; // TRON, BSC, SOLANA, APTOS, TON
}

export class WithdrawDto {
  @IsNumber()
  @IsPositive()
  @Min(5) // Enforce minimum withdrawal at DTO level
  @Max(100000) // $100k max withdraw
  amount: number;

  @IsString()
  @IsNotEmpty()
  @IsEnum(['USD', 'SHC', 'SOL', 'USDT', 'NGN', 'GHS', 'GBP', 'EUR'])
  currency: string;

  @IsOptional()
  @IsString()
  @IsSolanaAddress()
  destinationAddress?: string;
  
  @IsOptional()
  @IsString()
  payoutMethodId?: string;
  
  @IsOptional()
  @IsString()
  network?: string;
}

export class RedeemVoucherDto {
  @IsNotEmpty()
  @IsString()
  @MinLength(5)
  code: string;
}

export class CreatePayoutMethodDto {
    @IsNotEmpty()
    @IsString()
    @IsEnum(['FIAT', 'CRYPTO'])
    type: 'FIAT' | 'CRYPTO';

    @IsNotEmpty()
    @IsString()
    name: string;

    @IsNotEmpty()
    @IsObject()
    details: any; 

    @IsOptional()
    @IsBoolean()
    isDefault?: boolean;
}

export class SendTipDto {
    @IsNotEmpty()
    @IsString()
    targetUserId: string;

    @IsNumber()
    @IsPositive()
    @Max(10000)
    amount: number;

    @IsNotEmpty()
    @IsString()
    @IsEnum(['USD', 'SHC', 'SOL', 'USDT', 'NGN', 'GHS', 'GBP', 'EUR'])
    currency: string; // The currency the SENDER is paying with

    @IsOptional()
    @IsString()
    postId?: string;
}

export class TransferToTicketsDto {
    @IsNumber()
    @IsPositive()
    @Max(10000)
    amount: number;

    @IsNotEmpty()
    @IsString()
    @IsEnum(['USD', 'NGN', 'GHS', 'GBP', 'EUR'])
    currency: string;
}

export class LinkWalletDto {
    @IsNotEmpty()
    @IsString()
    @IsSolanaAddress()
    publicKey: string;

    @IsNotEmpty()
    @IsString()
    signature: string;

    @IsNotEmpty()
    @IsString()
    message: string;
}

export class ClaimShcDto {
    @IsNumber()
    @IsPositive()
    @Max(1000000)
    amount: number;
}
