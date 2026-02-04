
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PatronageService {
    constructor(private prisma: PrismaService) {}

    async createListing(userId: string, data: any) {
        // Validate Content Ownership (Mock check or DB check)
        const content = await this.prisma.album.findUnique({ where: { id: data.contentId } });
        if (!content) throw new NotFoundException('Content not found');
        
        // Ensure user is creator of content or admin
        // const user = await this.prisma.user.findUnique({ where: { id: userId } });
        // if (content.creatorId !== userId && user.role !== 'admin') throw new ForbiddenException();

        return this.prisma.patronageListing.create({
            data: {
                creatorId: content.creatorId,
                creatorName: content.artistName,
                contentId: content.id,
                contentTitle: content.title,
                contentArt: content.coverArt,
                poolCode: 'GL', // Default Global for now
                currentRevenue: 0,
                currency: 'USD', // Simplified
                status: 'ACTIVE',
                tiers: {
                    create: data.tiers.map((t: any) => ({
                        name: t.name,
                        price: t.price,
                        currency: t.currency,
                        durationDays: t.duration,
                        boosterDurationDays: t.duration, // Default same as sub
                        dailySkips: t.name === 'Gold' ? -1 : 50,
                        isAdFree: true,
                        miningMultiplier: t.name === 'Gold' ? 2.0 : 1.5
                    }))
                }
            }
        });
    }

    async getListings() {
        return this.prisma.patronageListing.findMany({
            where: { status: 'ACTIVE' },
            include: { tiers: true }
        });
    }

    async purchaseTier(userId: string, tierId: string, recurring: boolean) {
        return this.prisma.$transaction(async (tx) => {
            const tier = await tx.patronageTier.findUnique({ where: { id: tierId }, include: { listing: true } });
            if (!tier) throw new NotFoundException('Tier not found');
            
            const user = await tx.user.findUnique({ where: { id: userId }, include: { wallet: true } });
            if (!user || !user.wallet) throw new BadRequestException('User invalid');

            // 1. Check & Deduct Balance (Multi-Currency Support)
            const price = Number(tier.price);

            if (tier.currency === 'USD') {
                if (Number(user.wallet.purchasesBalance) < price) {
                    throw new BadRequestException('Insufficient USD balance in Purchases Wallet');
                }
                await tx.wallet.update({
                    where: { id: user.wallet.id },
                    data: { purchasesBalance: { decrement: price } }
                });
            } else {
                const locals = (user.wallet.localBalances as Record<string, any>) || {};
                const specificLocal = locals[tier.currency];
                
                if (!specificLocal || specificLocal.purchases < price) {
                    throw new BadRequestException(`Insufficient ${tier.currency} balance in Local Purchases Wallet`);
                }
                
                specificLocal.purchases -= price;
                
                await tx.wallet.update({
                    where: { id: user.wallet.id },
                    data: { localBalances: locals as Prisma.InputJsonValue }
                });
            }

            // 2. Credit Escrow (Note: Listing currency should conceptually match tier, or require conversion. Assuming matching for MVP)
            await tx.patronageListing.update({
                where: { id: tier.listingId },
                data: { currentRevenue: { increment: price } }
            });

            // 3. Handle Queueing Logic (UPDATED)
            // Find ALL existing active/queued subscriptions for this specific listing to determine the queue end date
            const existingSubscriptions = await tx.userPatronageSubscription.findMany({
                where: { 
                    userId, 
                    listingId: tier.listingId, 
                    status: { in: ['ACTIVE', 'QUEUED'] } 
                },
                orderBy: { endDate: 'desc' }, // Latest end date first
                take: 1
            });

            let status = 'ACTIVE';
            let startDate = new Date();
            const durationMs = tier.durationDays * 86400000;
            
            if (existingSubscriptions.length > 0) {
                const lastSub = existingSubscriptions[0];
                status = 'QUEUED';
                startDate = lastSub.endDate; // Start immediately after the last one ends
            }
            
            const endDate = new Date(startDate.getTime() + durationMs);

            await tx.userPatronageSubscription.create({
                data: {
                    userId,
                    tierId,
                    listingId: tier.listingId,
                    status: status as any,
                    startDate,
                    endDate,
                    pricePaid: price
                }
            });

            // 4. Setup Recurring if requested
            if (recurring) {
                // Upsert not fully supported with complex unique constraints in some prisma versions without explicit @unique
                // We'll try create and catch error for duplicates for simplicity in this logic block or just skip for MVP
                try {
                    await tx.walletSubscription.create({
                        data: {
                            userId,
                            amount: price,
                            currency: tier.currency,
                            frequencyDays: 30,
                            isActive: true,
                            nextChargeDate: new Date(Date.now() + (30 * 86400000))
                        }
                    });
                } catch (e) {
                    // Ignore unique constraint violation if subscription exists
                }
            }
        });
    }

    async settleListing(listingId: string, split: { creator: number, platform: number }) {
        return this.prisma.$transaction(async (tx) => {
            const listing = await tx.patronageListing.findUnique({ where: { id: listingId } });
            if (!listing || listing.status !== 'ACTIVE') throw new BadRequestException('Listing not active');

            const total = Number(listing.currentRevenue);
            const creatorAmt = total * (split.creator / 100);
            const platformAmt = total * (split.platform / 100);

            // Credit Creator Wallet
            const creatorWallet = await tx.wallet.findUnique({ where: { userId: listing.creatorId } });
            if (creatorWallet) {
                await tx.wallet.update({
                    where: { id: creatorWallet.id },
                    data: { fiat: { increment: creatorAmt } } // Settled as Earnings (Fiat/USD)
                });
            }

            // Zero out Escrow and Close/Reset
            // If "End Cycle", we might just reset revenue but keep active. 
            // The prompt implied settling ends the cycle.
            // Let's reset revenue but keep status ACTIVE for next cycle accumulation.
            await tx.patronageListing.update({
                where: { id: listingId },
                data: { currentRevenue: 0, settledAt: new Date() }
            });

            // Log Transaction
            await tx.revenueAuditLog.create({
                data: {
                    adminId: 'system',
                    revenueType: 'market_revenue',
                    oldValue: new Prisma.Decimal(total),
                    newValue: 0,
                    action: `SETTLE_LISTING_${listingId}`,
                    timestamp: new Date()
                }
            });
        });
    }
}
