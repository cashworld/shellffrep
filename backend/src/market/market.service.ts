import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PurchaseItemDto } from './dto/market.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class MarketService {
    private readonly logger = new Logger(MarketService.name);

    constructor(private prisma: PrismaService) {}

    async getActiveItems() {
        return this.prisma.marketItem.findMany({
            where: { isActive: true }
        });
    }

    async getUserInventory(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { inventory: true }
        });
        return (user?.inventory as any[]) || [];
    }

    async purchaseItem(userId: string, dto: PurchaseItemDto) {
        const item = await this.prisma.marketItem.findUnique({ where: { id: dto.itemId } });
        const user = await this.prisma.user.findUnique({ 
            where: { id: userId },
            include: { wallet: true }
        });

        if (!item || !user || !user.wallet) throw new BadRequestException('Order invalid');

        // 1. Resolve Price based on Territory
        let finalPrice = item.basePrice;
        let finalCurrency = item.baseCurrency;

        if (dto.useCurrency !== 'USD') {
            const overrides = item.regionalOverrides as Record<string, any>;
            const override = overrides?.[dto.useCurrency];
            if (override) {
                finalPrice = override.price;
                finalCurrency = override.currency;
            }
        }

        // 2. Perform Deduction
        const wallet = user.wallet;
        await this.prisma.$transaction(async (tx) => {
            if (finalCurrency === 'USD') {
                if (Number(wallet.purchasesBalance) < finalPrice) throw new BadRequestException('Insufficient USD');
                await tx.wallet.update({
                    where: { id: wallet.id },
                    data: { purchasesBalance: { decrement: finalPrice } }
                });
            } else {
                const locals = (wallet.localBalances as Record<string, any>) || {};
                const local = locals[finalCurrency];
                if (!local || local.purchases < finalPrice) throw new BadRequestException(`Insufficient ${finalCurrency}`);
                local.purchases -= finalPrice;
                await tx.wallet.update({
                    where: { id: wallet.id },
                    data: { localBalances: locals as Prisma.InputJsonValue }
                });
            }

            // 3. Update Revenue Ledger - Track per region in System Config or Audit
            const regionKey = finalCurrency === 'USD' ? 'GLOBAL' : dto.useCurrency;
            await tx.revenueAuditLog.create({
                data: {
                    adminId: 'system',
                    revenueType: 'market_revenue',
                    oldValue: 0,
                    newValue: new Prisma.Decimal(finalPrice),
                    action: `MARKET_INFLOW_${regionKey}`,
                    timestamp: new Date()
                }
            });

            // 4. Add to Inventory (Stored state)
            const inventory = (user.inventory as any[]) || [];
            
            // Added activatedAt and expiresAt to initial object to avoid 'Property does not exist' errors later
            const newItem = {
                id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                itemId: item.id,
                name: item.name,
                category: item.category,
                type: item.type,
                icon: item.icon,
                imageUrl: item.imageUrl,
                multiplier: item.multiplier,
                durationHours: item.durationHours,
                isActivated: false,
                activatedAt: undefined as string | undefined,
                expiresAt: undefined as string | undefined,
                quantity: 1,
                isConsumable: item.category === 'utility' || item.category === 'booster',
                purchasedAt: new Date().toISOString()
            };

            // Collection items auto-activate
            if (item.category === 'collection') {
                newItem.isActivated = true;
                newItem.activatedAt = new Date().toISOString();
            }

            inventory.push(newItem);

            await tx.user.update({
                where: { id: userId },
                data: { inventory: inventory as Prisma.InputJsonValue }
            });

            // 5. standard Transaction record
            await tx.transaction.create({
                data: {
                    walletId: wallet.id,
                    type: 'MARKET_PURCHASE',
                    amount: -finalPrice,
                    currency: finalCurrency,
                    status: 'COMPLETED',
                    description: `Market: ${item.name}`,
                    timestamp: new Date()
                }
            });
        });

        return { success: true };
    }

    async activateItem(userId: string, inventoryId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');

        const inventory = (user.inventory as any[]) || [];
        const itemIdx = inventory.findIndex(i => i.id === inventoryId);
        
        if (itemIdx === -1) throw new NotFoundException('Equipment not found');
        const item = inventory[itemIdx];
        if (item.isActivated) throw new BadRequestException('Equipment already running');

        const now = Date.now();
        item.isActivated = true;
        item.activatedAt = new Date().toISOString();

        if (item.durationHours) {
            // SAFE BOOSTER BLOAT: STACKING STRATEGY
            // Search for existing active items of the same type
            const activeStack = inventory.find(i => 
                i.id !== inventoryId && 
                i.type === item.type && 
                i.isActivated && 
                i.expiresAt && 
                new Date(i.expiresAt).getTime() > now
            );

            if (activeStack) {
                // ADDITIVE DURATION RULE: Safest strategy to prevent multiplier bloat
                // If I have 2 hours of 2.5x active, and I use another 2 hours of 2.5x,
                // I gain 2 more hours, not 5.0x.
                const currentExpiry = new Date(activeStack.expiresAt).getTime();
                const extension = item.durationHours * 3600 * 1000;
                activeStack.expiresAt = new Date(currentExpiry + extension).toISOString();
                
                // Set this item's expiry to now to mark it as consumed/merged
                item.expiresAt = new Date(now).toISOString();
                item.status = 'MERGED';
            } else {
                // New timer start
                item.expiresAt = new Date(now + (item.durationHours * 3600 * 1000)).toISOString();
            }

            // Sync specifically with Patronage features if needed
            if (item.type === 'chrono_shield' && user.patronage) {
                const patronage = (user.patronage as any);
                patronage.adShieldExpiresAt = activeStack ? activeStack.expiresAt : item.expiresAt;
                await this.prisma.user.update({
                    where: { id: userId },
                    data: { patronage: patronage as Prisma.InputJsonValue }
                });
            }
        }

        await this.prisma.user.update({
            where: { id: userId },
            data: { inventory: inventory as Prisma.InputJsonValue }
        });

        return { success: true, item };
    }

    async getRevenueReport() {
        // Mocked implementation: In production, sum transactions where type = MARKET_PURCHASE grouped by currency/region
        const audit = await this.prisma.revenueAuditLog.findMany({
            where: { revenueType: 'market_revenue' },
            orderBy: { timestamp: 'desc' }
        });
        
        const regions: Record<string, any> = {};
        audit.forEach(a => {
            const regionMatch = a.action.match(/MARKET_INFLOW_(.+)/);
            const region = regionMatch ? regionMatch[1] : 'GLOBAL';
            if (!regions[region]) {
                regions[region] = { id: `rev-${region.toLowerCase()}`, region, revenue: 0, currency: region === 'GLOBAL' ? 'USD' : 'LOCAL', lastAdjusted: a.timestamp };
            }
            regions[region].revenue += Number(a.newValue);
        });

        return Object.values(regions);
    }

    async adjustRevenue(region: string, action: 'RESET' | 'DEDUCT', amount?: number) {
        // Admin modification of the ledger
        return this.prisma.revenueAuditLog.create({
            data: {
                adminId: 'admin',
                revenueType: 'market_revenue',
                oldValue: 0,
                newValue: new Prisma.Decimal(amount || 0),
                action: `${action}_${region}`,
                timestamp: new Date()
            }
        });
    }
}