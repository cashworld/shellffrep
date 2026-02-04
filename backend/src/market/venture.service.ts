
import { Injectable, BadRequestException, NotFoundException, Logger, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ProposeVentureDto, AdminUpdateVentureDetailsDto } from './dto/market.dto';

@Injectable()
export class VentureService {
  private readonly logger = new Logger(VentureService.name);

  constructor(private prisma: PrismaService) {}

  async getVentures() {
    return this.prisma.venture.findMany({
      where: { status: { in: ['FUNDING', 'ACTIVE', 'PUBLISHED'] } },
      orderBy: { createdAt: 'desc' },
      include: { creator: { select: { name: true } }, wallet: true }
    });
  }

  async getMyVentures(userId: string) {
      return this.prisma.venture.findMany({
          where: { creatorId: userId },
          orderBy: { createdAt: 'desc' },
          include: { wallet: true }
      });
  }

  async getManagedVentures(userId: string) {
      return this.prisma.venture.findMany({
          where: { managerId: userId },
          orderBy: { createdAt: 'desc' }
      });
  }

  async getVentureReport(userId: string, ventureId: string, role: string) {
      const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) throw new NotFoundException('Venture not found');

      // Authorization Check
      if (role !== 'admin' && venture.managerId !== userId && venture.creatorId !== userId) {
          throw new ForbiddenException('You do not have access to this report');
      }

      const txs = await this.prisma.ventureTransaction.findMany({
          where: { ventureId },
          orderBy: { createdAt: 'desc' }
      });

      return {
          ventureId,
          totalRevenueInjected: Number(venture.totalYieldInjected || 0),
          totalDistributed: Number(venture.totalYieldInjected || 0), // Simplifying for MVP (assumes 100% payout)
          investorCount: await this.prisma.projectKey.count({ where: { ventureId } }),
          transactionHistory: txs.map(t => ({
              id: t.id,
              date: t.createdAt.toISOString(),
              type: t.type,
              amount: Number(t.amount),
              currency: t.currency,
              description: t.description
          }))
      };
  }

  async proposeVenture(userId: string, dto: ProposeVentureDto) {
      const creator = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!creator) throw new NotFoundException('Creator not found');

      const calculatedGoal = dto.keyPrice * dto.totalKeys;
      if (Math.abs(calculatedGoal - dto.fundingGoal) > 1) {
          throw new BadRequestException('Funding goal must equal Key Price * Total Keys');
      }

      if (dto.scope === 'CREATOR') {
           const existing = await this.prisma.venture.findFirst({
               where: { beneficiaryId: userId, scope: 'CREATOR', status: { not: 'CANCELLED' } }
           });
           if (existing) throw new BadRequestException('You already have an active Legacy Venture.');
      }

      return this.prisma.venture.create({
          data: {
              creatorId: userId,
              creatorName: creator.name,
              title: dto.title,
              description: dto.description,
              type: dto.type,
              coverArt: dto.coverArt,
              fundingGoal: dto.fundingGoal,
              keyPrice: dto.keyPrice,
              baseCurrency: dto.baseCurrency || 'USD',
              forceLocalCurrency: dto.forceLocalCurrency || false,
              totalKeys: dto.totalKeys,
              keysSold: 0,
              status: dto.scope === 'CREATOR' ? 'PROPOSED' : 'PROPOSED',
              totalYieldInjected: 0,
              currentYieldPerKey: 0,
              yieldDivertPercent: 20,
              allowMultipleKeys: dto.allowMultipleKeys || false,
              maxKeysPerUser: dto.maxKeysPerUser || 1,
              presentationMedia: dto.presentationMedia as Prisma.InputJsonValue,
              scope: dto.scope || 'PROJECT',
              beneficiaryId: dto.scope === 'CREATOR' ? userId : undefined,
              incomeConfig: dto.incomeConfig as Prisma.InputJsonValue,
              wallet: dto.scope === 'CREATOR' ? {
                  create: {
                      shc: 0,
                      fiat: 0,
                      sol: 0,
                      localBalances: {}
                  }
              } : undefined
          }
      });
  }

  async adminCreateVenture(dto: ProposeVentureDto & { creatorId: string }) {
      const creator = await this.prisma.user.findUnique({ where: { sci: dto.creatorId } });
      if (!creator) throw new NotFoundException(`Creator with SCI ${dto.creatorId} not found`);

      return this.prisma.venture.create({
          data: {
              creatorId: creator.id,
              creatorName: creator.name,
              title: dto.title,
              description: dto.description,
              type: dto.type,
              coverArt: dto.coverArt,
              fundingGoal: dto.fundingGoal,
              keyPrice: dto.keyPrice,
              baseCurrency: dto.baseCurrency || 'USD',
              forceLocalCurrency: dto.forceLocalCurrency || false,
              totalKeys: dto.totalKeys,
              keysSold: 0,
              status: 'FUNDING',
              totalYieldInjected: 0,
              currentYieldPerKey: 0,
              yieldDivertPercent: 20,
              allowMultipleKeys: dto.allowMultipleKeys || false,
              maxKeysPerUser: dto.maxKeysPerUser || 1,
              presentationMedia: dto.presentationMedia as Prisma.InputJsonValue,
              scope: dto.scope || 'PROJECT',
              beneficiaryId: dto.scope === 'CREATOR' ? creator.id : undefined,
              incomeConfig: dto.incomeConfig as Prisma.InputJsonValue,
              wallet: {
                  create: {
                      shc: 0,
                      fiat: 0,
                      sol: 0,
                      localBalances: {}
                  }
              }
          }
      });
  }

  async linkContentToVenture(ventureId: string, contentId: string, divertPercent: number) {
      const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) throw new NotFoundException('Venture not found');

      return this.prisma.venture.update({
          where: { id: ventureId },
          data: {
              contentId,
              yieldDivertPercent: divertPercent
          }
      });
  }

  async adminUpdateVentureDetails(ventureId: string, dto: AdminUpdateVentureDetailsDto) {
      const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) throw new NotFoundException('Venture not found');

      return this.prisma.venture.update({
          where: { id: ventureId },
          data: {
              title: dto.title ?? venture.title,
              description: dto.description ?? venture.description,
              roiProjection: dto.roiProjection,
              targetDemographics: dto.targetDemographics,
              allowMultipleKeys: dto.allowMultipleKeys ?? venture.allowMultipleKeys,
              maxKeysPerUser: dto.maxKeysPerUser ?? venture.maxKeysPerUser
          }
      });
  }

  // --- PORTFOLIO & DIVIDEND INDEX CALCULATION ---
  async getPortfolio(userId: string) {
    const keys = await this.prisma.projectKey.findMany({
      where: { userId },
      include: { venture: true }
    });

    // Calculate claimable yield for each key on the fly
    return keys.map(key => {
        const ventureIndices = (key.venture.yieldIndices as Record<string, number>) || {};
        const keyIndices = (key.lastSeenIndices as Record<string, number>) || {};
        const claimable: Record<string, number> = {};

        for (const [currency, vIndex] of Object.entries(ventureIndices)) {
            const kIndex = keyIndices[currency] || 0;
            if (vIndex > kIndex) {
                const diff = vIndex - kIndex;
                claimable[currency] = diff * key.quantity;
            }
        }

        return { ...key, claimableYield: claimable };
    });
  }

  // --- INJECTION (Admin / System Internal) ---
  // Simplified for legacy or simple use, calls core logic
  async injectYield(ventureId: string, amount: number, source: string) {
      // Assume USD for basic injection unless specific logic
      return this.injectExternalRevenue('system', ventureId, amount, 'USD', source, 'Internal Auto-Inject');
  }

  // --- PROJECT MANAGER INJECTION (External Revenue) ---
  async injectExternalRevenue(
      managerId: string, 
      ventureId: string, 
      grossAmount: number, 
      currency: string, 
      source: string, 
      description?: string
  ) {
      const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) throw new NotFoundException('Venture not found');
      
      // Verify Manager Permission (if not system)
      if (managerId !== 'system' && venture.managerId !== managerId && managerId !== 'u-admin') {
          throw new ForbiddenException('Not authorized manager for this venture');
      }

      if (venture.keysSold === 0) throw new BadRequestException('No keys sold, cannot distribute yield.');

      // 1. Calculate Investor Share
      const divertPct = Number(venture.yieldDivertPercent) || 20;
      const investorShare = grossAmount * (divertPct / 100);
      const yieldPerKey = investorShare / venture.keysSold;

      // 2. Update Dividend Index
      return this.prisma.$transaction(async (tx) => {
          const currentIndices = (venture.yieldIndices as Record<string, number>) || {};
          const currentVal = currentIndices[currency] || 0;
          const newIndices = { ...currentIndices, [currency]: currentVal + yieldPerKey };

          // Update Venture State
          await tx.venture.update({
              where: { id: ventureId },
              data: {
                  yieldIndices: newIndices,
                  totalYieldInjected: { increment: investorShare } // Summing varied currencies into one decimal for rough stat? Or just update index.
                  // For simple 'totalYieldInjected' stat, we might need a standardizer, or accept it's a rough mix.
                  // Let's rely on indices for accuracy.
              }
          });

          // Log Transaction
          await tx.ventureTransaction.create({
              data: {
                  ventureId,
                  type: 'EXTERNAL_INJECTION',
                  amount: investorShare,
                  grossAmount,
                  currency,
                  description: `${source} - ${description || ''}`,
                  performedBy: managerId
              }
          });

          return { success: true, yieldPerKey, totalDistributed: investorShare };
      });
  }

  // --- CLAIM YIELD (Investor Pull) ---
  async claimYield(userId: string, keyId: string) {
      return this.prisma.$transaction(async (tx) => {
          const key = await tx.projectKey.findUnique({ where: { id: keyId }, include: { venture: true } });
          if (!key || key.userId !== userId) throw new NotFoundException('Key not found');

          const ventureIndices = (key.venture.yieldIndices as Record<string, number>) || {};
          const keyIndices = (key.lastSeenIndices as Record<string, number>) || {};
          
          let totalClaimedValue = 0;
          const claimedDetails: any[] = [];
          const newKeyIndices = { ...keyIndices };

          for (const [currency, vIndex] of Object.entries(ventureIndices)) {
              const kIndex = keyIndices[currency] || 0;
              if (vIndex > kIndex) {
                  const diff = vIndex - kIndex;
                  const payout = diff * key.quantity;
                  
                  if (payout > 0) {
                      // Credit User Wallet
                      const userWallet = await tx.wallet.findUnique({ where: { userId } });
                      
                      if (currency === 'USD') {
                          await tx.wallet.update({ where: { id: userWallet.id }, data: { purchasesBalance: { increment: payout } } });
                      } else {
                          const locals = (userWallet.localBalances as any) || {};
                          const current = locals[currency] || { available: 0, locked: 0, purchases: 0 };
                          locals[currency] = { ...current, purchases: current.purchases + payout }; // Credit to purchases balance for re-investment/withdrawal
                          await tx.wallet.update({ where: { id: userWallet.id }, data: { localBalances: locals } });
                      }

                      // Update Index state for this key
                      newKeyIndices[currency] = vIndex;
                      
                      claimedDetails.push({ currency, amount: payout });
                      totalClaimedValue += payout; // Rough sum if mixed currencies
                      
                      // Log Transaction
                      await tx.transaction.create({
                          data: {
                              walletId: userWallet.id,
                              type: 'VENTURE_DIVIDEND',
                              amount: payout,
                              currency: currency,
                              status: 'COMPLETED',
                              description: `Yield Claim: ${key.venture.title}`
                          }
                      });
                  }
              }
          }

          if (claimedDetails.length === 0) throw new BadRequestException('No yield to claim.');

          // Update Key Record
          await tx.projectKey.update({
              where: { id: key.id },
              data: { 
                  lastSeenIndices: newKeyIndices,
                  yieldEarned: { increment: totalClaimedValue } // Approximate legacy stat
              }
          });

          return { success: true, claimed: claimedDetails };
      });
  }

  async claimAll(userId: string) {
      const keys = await this.prisma.projectKey.findMany({ where: { userId } });
      const results = [];
      for (const key of keys) {
          try {
              const res = await this.claimYield(userId, key.id);
              results.push(res);
          } catch (e) {
              // Skip empty ones
          }
      }
      return { success: true, claims: results.length };
  }

  // --- Purchase Logic (from previous turn) ---
  async purchaseKey(userId: string, ventureId: string, paymentCurrency: string, fingerprint: string, quantity: number = 1) {
    const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
    if (!venture || venture.status !== 'FUNDING') throw new BadRequestException('Venture not open for backing');
    
    const remainingKeys = venture.totalKeys - venture.keysSold;
    if (quantity > remainingKeys) throw new BadRequestException(`Not enough nodes available. Remaining: ${remainingKeys}`);

    if (venture.forceLocalCurrency && paymentCurrency !== venture.baseCurrency) {
        throw new BadRequestException(`This Sovereign Venture only accepts ${venture.baseCurrency}. Cross-currency backing is disabled.`);
    }

    const existingKeyRecord = await this.prisma.projectKey.findFirst({
      where: { userId, ventureId }
    });

    const currentOwned = existingKeyRecord ? existingKeyRecord.quantity : 0;
    
    if (!venture.allowMultipleKeys && quantity > 1) throw new BadRequestException('Multiple units not allowed for this project');
    if (currentOwned + quantity > venture.maxKeysPerUser) {
        throw new BadRequestException(`Cap reached. Max per user is ${venture.maxKeysPerUser}. You already hold ${currentOwned}.`);
    }

    const anchorConflict = await this.prisma.projectKey.findFirst({
      where: { ventureId, deviceAnchor: fingerprint, userId: { not: userId } }
    });
    if (anchorConflict) throw new BadRequestException('Security Alert: Hardware limit reached.');

    const basePrice = Number(venture.keyPrice); 
    const totalBaseCost = basePrice * quantity;
    
    let userDeductionAmount = totalBaseCost;
    let exchangeRateApplied = 1.0;

    if (paymentCurrency === venture.baseCurrency) {
        userDeductionAmount = totalBaseCost;
        exchangeRateApplied = 1.0;
    } 
    else {
        let paymentToUsdRate = 1.0;
        let baseToUsdRate = 1.0;

        if (paymentCurrency !== 'USD') {
            const pool = await this.prisma.territoryPool.findUnique({ where: { code: paymentCurrency } }); 
            const pPool = await this.prisma.territoryPool.findFirst({ where: { currency: paymentCurrency } });
            if (!pPool) throw new BadRequestException(`Exchange rate unavailable for ${paymentCurrency}`);
            paymentToUsdRate = 1 / Number(pPool.exchangeRate);
        }

        if (venture.baseCurrency !== 'USD') {
            const bPool = await this.prisma.territoryPool.findFirst({ where: { currency: venture.baseCurrency } });
            if (!bPool) throw new BadRequestException(`Exchange rate unavailable for ${venture.baseCurrency}`);
            baseToUsdRate = 1 / Number(bPool.exchangeRate);
        }

        const conversionFactor = baseToUsdRate / paymentToUsdRate;
        userDeductionAmount = totalBaseCost * conversionFactor;
        
        const spread = 1.02; 
        userDeductionAmount = userDeductionAmount * spread;
        exchangeRateApplied = conversionFactor * spread;
    }

    return this.prisma.$transaction(async (tx) => {
        const wallet = await tx.wallet.findUnique({ where: { userId } });
        if (!wallet) throw new NotFoundException('Wallet missing');

        if (paymentCurrency === 'USD') {
            if (Number(wallet.purchasesBalance) < userDeductionAmount) throw new BadRequestException(`Insufficient USD. Required: $${userDeductionAmount.toFixed(2)}`);
            await tx.wallet.update({
                where: { id: wallet.id },
                data: { purchasesBalance: { decrement: userDeductionAmount } }
            });
        } else {
            const locals = (wallet.localBalances as Record<string, any>) || {};
            if (!locals[paymentCurrency] || locals[paymentCurrency].purchases < userDeductionAmount) {
                throw new BadRequestException(`Insufficient ${paymentCurrency}. Required: ${userDeductionAmount.toFixed(2)}`);
            }
            locals[paymentCurrency].purchases -= userDeductionAmount;
            await tx.wallet.update({
                where: { id: wallet.id },
                data: { localBalances: locals as Prisma.InputJsonValue }
            });
        }

        let key;
        if (existingKeyRecord) {
            key = await tx.projectKey.update({
                where: { id: existingKeyRecord.id },
                data: { 
                    quantity: { increment: quantity },
                    purchaseExchangeRate: exchangeRateApplied 
                }
            });
        } else {
            key = await tx.projectKey.create({
                data: {
                    userId,
                    ventureId,
                    purchasePrice: totalBaseCost,
                    purchaseCurrency: paymentCurrency,
                    purchaseExchangeRate: exchangeRateApplied,
                    deviceAnchor: fingerprint,
                    yieldEarned: 0,
                    quantity: quantity,
                    lastSeenIndices: venture.yieldIndices
                }
            });
        }

        await tx.venture.update({
            where: { id: ventureId },
            data: { keysSold: { increment: quantity } }
        });

        if (paymentCurrency !== venture.baseCurrency) {
            await tx.transaction.create({
                data: {
                    walletId: wallet.id,
                    type: 'VENTURE_BACKING',
                    amount: -userDeductionAmount,
                    currency: paymentCurrency,
                    status: 'COMPLETED',
                    description: `Bridge Backing: ${quantity} nodes in ${venture.baseCurrency} project via ${paymentCurrency}`,
                    method: 'CROSS_BORDER_BRIDGE'
                }
            });
        }

        return key;
    });
  }

  async manualAddNode(userId: string, ventureId: string) {
      const venture = await this.prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) throw new NotFoundException('Venture not found');

      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');

      const existingKey = await this.prisma.projectKey.findFirst({ where: { userId, ventureId } });
      if (existingKey && !venture.allowMultipleKeys) throw new BadRequestException('User already holds a node for this venture');

      return this.prisma.$transaction(async (tx) => {
          if (existingKey) {
             await tx.projectKey.update({
                 where: { id: existingKey.id },
                 data: { quantity: { increment: 1 } }
             });
          } else {
            await tx.projectKey.create({
                data: {
                    userId,
                    ventureId,
                    purchasePrice: 0,
                    purchaseCurrency: 'ADMIN_GIFT',
                    deviceAnchor: 'SYSTEM_MANUAL',
                    yieldEarned: 0,
                    quantity: 1,
                    lastSeenIndices: venture.yieldIndices
                }
            });
          }

          await tx.venture.update({
              where: { id: ventureId },
              data: { keysSold: { increment: 1 } }
          });

          return { success: true };
      });
  }

  // --- TREASURY DISTRIBUTION (LEGACY KEY) ---
  async distributeTreasury(ventureId: string, currency: string) {
      const venture = await this.prisma.venture.findUnique({ 
          where: { id: ventureId }, 
          include: { wallet: true } 
      });
      if (!venture || !venture.wallet) throw new NotFoundException('Venture/Treasury not found');

      let available = 0;

      if (currency === 'USD') available = Number(venture.wallet.fiat);
      else if (currency === 'SHC') available = Number(venture.wallet.shc);
      else {
          const locals = (venture.wallet.localBalances as any) || {};
          available = Number(locals[currency]?.available || 0);
      }

      if (available <= 0) throw new BadRequestException('No funds to distribute for this currency');

      // Use Inject Logic (but from internal wallet)
      // This is a "Sweep" from Treasury -> Dividend Index
      // 1. Debit Treasury
      // 2. Inject via Index
      
      await this.prisma.$transaction(async (tx) => {
           if (currency === 'USD') {
              await tx.wallet.update({ where: { id: venture.wallet.id }, data: { fiat: { decrement: available } } });
          } else if (currency === 'SHC') {
              await tx.wallet.update({ where: { id: venture.wallet.id }, data: { shc: { decrement: available } } });
          } else {
              const locals = (venture.wallet.localBalances as any) || {};
              locals[currency].available -= available;
              await tx.wallet.update({ where: { id: venture.wallet.id }, data: { localBalances: locals as Prisma.InputJsonValue } });
          }

          // Inject into Index
          // Note: Logic duplicated from injectExternalRevenue but handles index math directly
          const yieldPerKey = available / venture.keysSold;
          const currentIndices = (venture.yieldIndices as Record<string, number>) || {};
          const currentVal = currentIndices[currency] || 0;
          const newIndices = { ...currentIndices, [currency]: currentVal + yieldPerKey };

          await tx.venture.update({
              where: { id: ventureId },
              data: {
                  yieldIndices: newIndices,
                  totalYieldInjected: { increment: available }
              }
          });

           // Log Transaction
          await tx.ventureTransaction.create({
              data: {
                  ventureId,
                  type: 'LEGACY_SWEEP',
                  amount: available,
                  currency,
                  description: `Treasury Sweep`,
                  performedBy: 'system'
              }
          });
      });

      return { success: true, distributed: available };
  }
}
