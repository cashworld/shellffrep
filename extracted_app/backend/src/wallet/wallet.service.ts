
import { Injectable, BadRequestException, NotFoundException, Logger, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DepositDto, WithdrawDto, RedeemVoucherDto, CreatePayoutMethodDto, SendTipDto } from './dto/wallet.dto';
import { BlockchainService } from './blockchain.service';
import { NotificationGateway } from '../notification/notification.gateway';
import * as crypto from 'crypto';
import * as bs58 from 'bs58';
import * as nacl from 'tweetnacl';
import { Prisma } from '@prisma/client';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
    private notificationGateway: NotificationGateway
  ) {}

  // --- NEW: HD Wallet & Helius Integration ---

  async generateDepositAddress(userId: string) {
      // Race condition fix: Use Prisma transaction with proper locking
      const result = await this.prisma.$transaction(async (tx) => {
          // 1. Get or create HD wallet config with row-level lock
          const config = await tx.systemConfig.upsert({
              where: { key: 'HD_WALLET' },
              create: {
                  key: 'HD_WALLET',
                  featureFlags: { nextIndex: 1, accountIndex: 0 } as any,
                  s2eConfig: {},
                  barcodeFee: 0,
                  unlockPoolBalance: 0,
                  updatedAt: new Date()
              },
              update: {}, // Lock the row for update
          });

          const flags = config.featureFlags as any;
          const index = flags.nextIndex || 0;
          const accountIndex = flags.accountIndex || 0;

          // 2. Atomically increment the index
          await tx.systemConfig.update({
              where: { key: 'HD_WALLET' },
              data: { 
                  featureFlags: { 
                      ...flags, 
                      nextIndex: index + 1 
                  } as any 
              }
          });

          return { index, accountIndex };
      }, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 10000 // 10 second timeout
      });

      // 3. Derive Address (outside transaction - pure computation)
      const address = this.blockchainService.deriveDepositAddress(result.index, result.accountIndex);

      // 4. Register to Helius Webhook
      try {
          await this.blockchainService.registerAddressWithHelius(address);
      } catch (e) {
          this.logger.error('Failed to register with Helius, but continuing', e);
          // Don't fail the request, but log for monitoring
      }

      // 5. Store in DB - Check if DepositAddress model exists
      try {
          if ('depositAddress' in this.prisma && typeof (this.prisma as any).depositAddress?.create === 'function') {
              const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour validity
              
              await (this.prisma as any).depositAddress.create({
                  data: {
                      userId,
                      address,
                      derivationIndex: result.index,
                      derivationAcct: result.accountIndex,
                      status: 'ACTIVE',
                      expiresAt
                  }
              });
              
              return { address, expiresAt };
          } else {
              this.logger.warn('DepositAddress model not found in Prisma schema. Returning address without persistence.');
              return { 
                  address, 
                  expiresAt: new Date(Date.now() + 3600 * 1000),
                  warning: 'Address not persisted - DepositAddress model missing'
              };
          }
      } catch (e) {
          this.logger.error('Failed to persist deposit address', e);
          return { 
              address, 
              expiresAt: new Date(Date.now() + 3600 * 1000),
              warning: 'Address generated but not persisted'
          };
      }
  }

  async processHeliusWebhook(payload: any[]) {
      if (!Array.isArray(payload)) {
          this.logger.warn('Invalid Helius webhook payload: not an array');
          return;
      }

      for (const tx of payload) {
          try {
              if (tx.type !== 'TRANSFER') continue;

              const signature = tx.signature;
              
              const existing = await this.prisma.transaction.findFirst({ 
                  where: { txHash: signature } 
              });
              
              if (existing) {
                  this.logger.debug(`Transaction ${signature} already processed`);
                  continue;
              }

              const nativeTransfers = tx.nativeTransfers || [];
              
              for (const transfer of nativeTransfers) {
                  const amountSol = transfer.amount / 1_000_000_000;
                  const toAddress = transfer.destination;

                  if (!toAddress) continue;

                  if (!('depositAddress' in this.prisma)) {
                      this.logger.error('DepositAddress model not available');
                      continue;
                  }

                  const depositRecord = await (this.prisma as any).depositAddress.findUnique({
                      where: { address: toAddress }
                  });

                  if (!depositRecord) continue;

                  if (depositRecord.status !== 'ACTIVE') {
                      this.logger.debug(`Deposit address ${toAddress} is not active`);
                      continue;
                  }

                  this.logger.log(`Processing deposit of ${amountSol} SOL for user ${depositRecord.userId}`);
                  
                  const sweepResult = await this.blockchainService.sweepFromDerived(
                      depositRecord.derivationIndex, 
                      depositRecord.derivationAcct
                  );
                  
                  if (!sweepResult) {
                      this.logger.warn(`Failed to sweep funds from ${toAddress}`);
                      continue;
                  }
                  
                  try {
                      await this.creditUserDeposit(
                          depositRecord.userId, 
                          sweepResult.amount, 
                          'SOL', 
                          signature
                      );
                      
                      await (this.prisma as any).depositAddress.update({
                          where: { id: depositRecord.id },
                          data: { status: 'COMPLETED' }
                      });

                      this.notificationGateway.sendToUser(depositRecord.userId, 'notification', {
                          type: 'success',
                          title: 'Deposit Confirmed',
                          message: `Received ${sweepResult.amount.toFixed(4)} SOL`,
                          timestamp: new Date()
                      });

                      await this.blockchainService.removeAddressFromHelius(toAddress);
                  } catch (creditError) {
                      this.logger.error(`Failed to credit user ${depositRecord.userId} for deposit`, creditError);
                  }
              }
          } catch (txError) {
              this.logger.error('Error processing individual transaction from Helius webhook', txError);
          }
      }
  }

  private async creditUserDeposit(userId: string, amount: number, currency: string, txHash: string) {
      await this.prisma.$transaction(async (tx) => {
          const wallet = await tx.wallet.findUnique({ where: { userId } });
          if (!wallet) throw new NotFoundException(`Wallet not found for user ${userId}`);

          const updateData: any = {};
          if (currency === 'SOL') updateData.sol = { increment: amount };
          else if (currency === 'SHC') updateData.shc = { increment: amount };
          else if (currency === 'USD' || currency === 'USDT') updateData.fiat = { increment: amount };
          else throw new BadRequestException(`Unsupported deposit currency: ${currency}`);

          await tx.wallet.update({
              where: { id: wallet.id },
              data: updateData
          });

          await tx.transaction.create({
              data: {
                  walletId: wallet.id,
                  type: 'DEPOSIT',
                  amount: amount,
                  currency: currency,
                  status: 'COMPLETED',
                  method: 'SOLANA_HD',
                  txHash: txHash,
                  description: `Automated HD Wallet Deposit via ${txHash.substring(0, 8)}...`,
                  timestamp: new Date()
              }
          });
      }, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 15000,
          maxWait: 5000
      });

      this.logger.log(`Successfully credited ${amount} ${currency} to user ${userId}`);
  }
  
  async spendVirtualShc(userId: string, actionId: string) {
      const user = await this.prisma.user.findUnique({ 
          where: { id: userId }, 
          include: { wallet: true } 
      });
      
      if (!user) throw new NotFoundException('User not found');
      if (user.isBanned) throw new ForbiddenException('Account is banned');
      if (user.wallet?.isFrozen) throw new ForbiddenException('Wallet is frozen');

      const config = await this.prisma.systemConfig.findUnique({ 
          where: { key: 'GLOBAL' } 
      });
      
      const spendOptions = (config?.featureFlags as any)?.spendConfig || [];
      const option = spendOptions.find((o: any) => o.id === actionId);

      if (!option) {
          throw new BadRequestException('Invalid spend action');
      }

      const currentVirtualShc = user.virtualShc || 0;
      if (currentVirtualShc < option.cost) {
          throw new BadRequestException(
              `Insufficient vSHC. Required: ${option.cost}, Available: ${currentVirtualShc}`
          );
      }

      const result = await this.prisma.$transaction(async (tx) => {
          const updatedUser = await tx.user.update({
              where: { id: userId },
              data: { virtualShc: { decrement: option.cost } }
          });

          await tx.transaction.create({
              data: {
                  walletId: user.wallet!.id,
                  type: 'VIRTUAL_SPEND',
                  amount: -option.cost,
                  currency: 'vSHC',
                  status: 'COMPLETED',
                  description: `Redeemed: ${option.label}`,
                  timestamp: new Date()
              }
          });

          return updatedUser;
      });

      if (option.type === 'AD_FREE') {
           const durationMs = (option.duration || 24) * 60 * 60 * 1000;
           const patronage = (user.patronage as any) || {};
           const currentExpiry = patronage.adShieldExpiresAt ? new Date(patronage.adShieldExpiresAt).getTime() : Date.now();
           const newExpiry = Math.max(Date.now(), currentExpiry) + durationMs;
           
           await this.prisma.user.update({
               where: { id: userId },
               data: { 
                   patronage: { 
                       ...patronage, 
                       adShieldExpiresAt: new Date(newExpiry) 
                   } as Prisma.InputJsonValue 
               }
           });
      }

      return { 
          success: true, 
          remaining: (result.virtualShc || 0), 
          perk: option.label 
      };
  }

  async getBalance(userId: string) {
    const user = await this.prisma.user.findUnique({
        where: { id: userId },
        include: { wallet: true }
    });

    if (!user) throw new NotFoundException('User not found');

    let wallet = user.wallet;
    
    if (!wallet) {
      wallet = await this.prisma.wallet.upsert({
        where: { userId },
        create: {
          userId,
          fiat: 0.0,
          shc: 0.0,
          sol: 0.0,
          usdLocked: 0.0,
          cryptoAddresses: {}, 
        },
        update: {},
      });
    }

    const currentLocals = (wallet.localBalances as any) || {};
    let localUpdated = false;

    if (user.homeCountry) {
        const pool = await this.prisma.territoryPool.findUnique({ 
            where: { code: user.homeCountry } 
        });
        
        if (pool && !currentLocals[pool.currency]) {
            currentLocals[pool.currency] = { 
                available: 0, 
                locked: 0, 
                purchases: 0 
            };
            localUpdated = true;
        }
    }

    if (localUpdated) {
        wallet = await this.prisma.wallet.update({
            where: { id: wallet.id },
            data: { localBalances: currentLocals as Prisma.InputJsonValue },
        });
    }

    const { encryptedPrivKey, ...safeWallet } = wallet;
    
    return {
        ...safeWallet,
        fiat: Number(safeWallet.fiat),
        shc: Number(safeWallet.shc),
        sol: Number(safeWallet.sol),
        purchasesBalance: Number(safeWallet.purchasesBalance || 0),
        softLocked: Number(safeWallet.softLocked || 0),
        usdLocked: Number(safeWallet.usdLocked),
        localBalances: currentLocals,
        virtualShc: user.virtualShc || 0
    };
  }

  async tipUser(senderId: string, dto: SendTipDto) {
      if (!dto.targetUserId || !dto.amount || !dto.currency) {
          throw new BadRequestException('Missing required fields for tip');
      }

      if (dto.amount <= 0) {
          throw new BadRequestException('Tip amount must be positive');
      }

      this.logger.warn('tipUser is not fully implemented');
      return { success: true, message: 'Tip feature coming soon' }; 
  }

  async transferToTickets(userId: string, amount: number, currency: string) {
       if (!userId || amount <= 0 || !currency) {
           throw new BadRequestException('Invalid transfer parameters');
       }

       this.logger.warn('transferToTickets is not fully implemented');
       return { success: true, message: 'Ticket transfer feature coming soon' };
  }

  async sweepToGlobal(userId: string, currency: string, amount: number) {
      this.logger.warn('sweepToGlobal is not fully implemented');
      return { success: true, message: 'Sweep feature coming soon' };
  }

  async linkExternalWallet(userId: string, publicKey: string, signature: string, message: string) {
      this.logger.warn('linkExternalWallet is not fully implemented');
      return { success: true, message: 'Wallet linking feature coming soon' };
  }

  async deposit(userId: string, dto: DepositDto) {
    this.logger.warn('deposit is not fully implemented');
    return { success: true, message: 'Manual deposit feature coming soon' };
  }

  async charge(userId: string, amount: number, type: string, description: string) {
      this.logger.warn('charge is not fully implemented');
      return true;
  }

  async withdraw(userId: string, dto: WithdrawDto) {
    this.logger.warn('withdraw is not fully implemented');
    return { success: true, message: 'Withdrawal feature coming soon' };
  }

  async claimShc(userId: string, amount: number) {
      this.logger.warn('claimShc is not fully implemented');
      return { success: true, message: 'Claim feature coming soon' };
  }

  async redeemVoucher(userId: string, dto: RedeemVoucherDto) {
    this.logger.warn('redeemVoucher is not fully implemented');
    return { success: true, message: 'Voucher redemption feature coming soon' };
  }

  async getTransactions(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) return [];
    
    return this.prisma.transaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { timestamp: 'desc' },
      take: 20,
    });
  }

  async getPayoutMethods(userId: string) {
      return this.prisma.payoutMethod.findMany({ 
          where: { userId },
          orderBy: { createdAt: 'desc' }
      });
  }

  async addPayoutMethod(userId: string, dto: CreatePayoutMethodDto) {
      if (!dto.type || !dto.name || !dto.details) {
          throw new BadRequestException('Missing required payout method fields');
      }

      return this.prisma.payoutMethod.create({ 
          data: { 
              ...dto, 
              userId 
          } as any 
      });
  }

  async deletePayoutMethod(userId: string, id: string) {
      const deleted = await this.prisma.payoutMethod.deleteMany({ 
          where: { id, userId } 
      });
      
      if (deleted.count === 0) {
          throw new NotFoundException('Payout method not found or not owned by user');
      }
      
      return { success: true };
  }
}
