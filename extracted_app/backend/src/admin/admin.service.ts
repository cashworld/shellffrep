
import { Injectable, Logger, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { VaultService } from '../vault/vault.service';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { UpdateSystemConfigDto, CreateTaxonomyDto, CreateManagerDto } from './dto/admin.dto';
import { MiningConfig } from '../../../types';
import { Buffer } from 'buffer';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
      private prisma: PrismaService,
      private vaultService: VaultService,
      @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  async getSystemConfig(): Promise<any> {
    const cacheKey = 'system_config_global';
    const cached = await this.cacheManager.get(cacheKey);
    if (cached) return cached;

    const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
    const result = config || { 
        featureFlags: {}, 
        aiConfig: {}, 
        socialConfig: { reactionCosts: { standard: 0, premium: 5 } }, 
        adsConfig: {},
        ghostConfig: { maxPerUser: 2, allowGhostComments: true },
        tippingConfig: { enabled: true, allowShc: true, allowFiat: true, allowCrossBorder: true, fiatFeePercent: 5 },
        miningConfig: { enabled: true, baseRate: 0.001, globalDailyCap: 10000, userDailyCap: 50 },
        antiFraudConfig: { entropyThreshold: 0.8, proofIntervalMinutes: 60 },
        spendConfig: [],
        projectedExchangeRate: 0.01 
    };

    await this.cacheManager.set(cacheKey, result, 300000); 
    return result;
  }

  async updateSystemConfig(data: UpdateSystemConfigDto): Promise<any> {
      const updateData: any = {};
      if (data.featureFlags) updateData.featureFlags = data.featureFlags as Prisma.InputJsonValue;
      if (data.s2eConfig) updateData.s2eConfig = data.s2eConfig as Prisma.InputJsonValue;
      if (data.usdS2eConfig) updateData.usdS2eConfig = data.usdS2eConfig as Prisma.InputJsonValue;
      if (data.antiFraudConfig) updateData.antiFraudConfig = data.antiFraudConfig as Prisma.InputJsonValue;
      if (data.withdrawalConfig) updateData.withdrawalConfig = data.withdrawalConfig as Prisma.InputJsonValue;
      if (data.emailConfig) updateData.emailConfig = data.emailConfig as Prisma.InputJsonValue;
      if (data.tokenomicsConfig) updateData.tokenomicsConfig = data.tokenomicsConfig as Prisma.InputJsonValue;
      if (data.shcConfig) updateData.shcConfig = data.shcConfig as Prisma.InputJsonValue;
      if (data.socialConfig) updateData.socialConfig = data.socialConfig as Prisma.InputJsonValue;
      if (data.adsConfig) updateData.adsConfig = data.adsConfig as Prisma.InputJsonValue;
      if (data.ghostConfig) updateData.ghostConfig = data.ghostConfig as Prisma.InputJsonValue;
      if (data.tippingConfig) updateData.tippingConfig = data.tippingConfig as Prisma.InputJsonValue;
      if ((data as any).miningConfig) updateData.miningConfig = (data as any).miningConfig as Prisma.InputJsonValue;
      
      if (data.spendConfig) updateData.spendConfig = data.spendConfig as Prisma.InputJsonValue;
      if (data.projectedExchangeRate !== undefined) updateData.projectedExchangeRate = data.projectedExchangeRate;

      const result = await this.prisma.systemConfig.update({ where: { key: 'GLOBAL' }, data: updateData });
      
      await this.cacheManager.del('system_config_global');
      this.logger.log(`System config updated by Admin`);
      
      return result;
  }
  
  async generateAirdropSnapshot() {
      const holders = await this.prisma.user.findMany({
          where: { virtualShc: { gt: 0 } },
          select: {
              id: true,
              email: true,
              virtualShc: true,
              wallet: {
                  select: { externalWalletAddress: true }
              }
          }
      });
      
      const header = 'UserID,Email,VirtualBalance,SolanaAddress\n';
      const rows = holders.map(u => 
          `${u.id},${u.email},${u.virtualShc},${u.wallet?.externalWalletAddress || ''}`
      ).join('\n');
      
      return header + rows;
  }
  
  async massFreezeCluster(anchor: string, reason: string) {
      if (!anchor) throw new BadRequestException('Anchor is required');
      
      this.logger.warn(`Mass freezing cluster with anchor ${anchor}. Reason: ${reason}`);
      
      const result = await this.prisma.user.updateMany({
          where: { deviceAnchor: anchor },
          data: { isBanned: true }
      });
      
      await this.prisma.user.updateMany({
          where: { deviceAnchor: anchor },
          data: { virtualShc: 0 }
      });
      
      return { success: true, count: result.count, message: `Froze ${result.count} accounts in cluster.` };
  }
  
  async seizeVirtualAssets(userId: string, reason: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      
      const amountSeized = user.virtualShc || 0;
      
      await this.prisma.user.update({
          where: { id: userId },
          data: { virtualShc: 0 }
      });
      
      this.logger.log(`Seized ${amountSeized} vSHC from user ${userId}. Reason: ${reason}`);
      return { success: true, seized: amountSeized };
  }

  async getMiningConfig(): Promise<MiningConfig> {
      const config = await this.getSystemConfig();
      return (config as any).miningConfig || {
          enabled: true,
          baseRate: 0.001,
          globalDailyCap: 10000,
          userDailyCap: 50
      };
  }

  async updateMiningConfig(config: MiningConfig): Promise<void> {
      await this.updateSystemConfig({ miningConfig: config } as any);
  }

  async getTaxonomy() {
      let config = await this.prisma.systemConfig.findUnique({ where: { key: 'TAXONOMY' } });
      
      if (!config) {
          config = await this.prisma.systemConfig.create({
              data: {
                  key: 'TAXONOMY',
                  featureFlags: [] 
              }
          });
      }
      return config.featureFlags || []; 
  }

  async addTaxonomyNode(node: CreateTaxonomyDto & { id: string, isEnabled: boolean, isSystem: boolean }) {
      const current = await this.getTaxonomy() as any[];
      if (current.find(n => n.id === node.id)) return current;
      
      const updated = [...current, node];
      await this.prisma.systemConfig.update({
          where: { key: 'TAXONOMY' },
          data: { featureFlags: updated as Prisma.InputJsonValue }
      });
      return updated;
  }

  async updateTaxonomyNode(id: string, isEnabled: boolean) {
      const current = await this.getTaxonomy() as any[];
      const updated = current.map(n => n.id === id ? { ...n, isEnabled } : n);
      
      await this.prisma.systemConfig.update({
          where: { key: 'TAXONOMY' },
          data: { featureFlags: updated as Prisma.InputJsonValue }
      });
      return updated;
  }

  async deleteTaxonomyNode(id: string) {
      const current = await this.getTaxonomy() as any[];
      const updated = current.filter(n => n.id !== id);
      
      await this.prisma.systemConfig.update({
          where: { key: 'TAXONOMY' },
          data: { featureFlags: updated as Prisma.InputJsonValue }
      });
      return updated;
  }

  async getSocialTrends() {
      const cacheKey = 'social_trends_agg';
      const cached = await this.cacheManager.get(cacheKey);
      if (cached) return cached;

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const posts = await this.prisma.post.findMany({
          where: { createdAt: { gte: sevenDaysAgo } },
          select: { content: true, mediaId: true, mediaType: true },
          take: 5000
      });

      const tagMap = new Map<string, number>();
      posts.forEach(p => {
          if (!p.content) return;
          const matches = p.content.match(/#[a-zA-Z0-9_]+/g);
          if (matches) {
              matches.forEach(tag => {
                  const t = tag.toLowerCase();
                  tagMap.set(t, (tagMap.get(t) || 0) + 1);
              });
          }
      });

      const hashtags = Array.from(tagMap.entries())
          .map(([tag, count]) => ({ tag, count, growth: Math.floor(Math.random() * 100) }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10);

      const mediaMap = new Map<string, { count: number, type: string }>();
      posts.forEach(p => {
          if (p.mediaId) {
              const current = mediaMap.get(p.mediaId) || { count: 0, type: p.mediaType };
              mediaMap.set(p.mediaId, { count: current.count + 1, type: p.mediaType });
          }
      });

      const sortedMedia = Array.from(mediaMap.entries())
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, 5);

      const viralContent = [];
      
      for (const [id, meta] of sortedMedia) {
          if (meta.type === 'TRACK') {
              const track = await this.prisma.track.findUnique({ where: { id } });
              if (track) viralContent.push({ id, title: track.title, artist: track.artistName, type: 'TRACK', shareCount: meta.count, coverArt: track.albumArt });
          } else {
              const album = await this.prisma.album.findUnique({ where: { id } });
              if (album) viralContent.push({ id, title: album.title, artist: album.artistName, type: album.type, shareCount: meta.count, coverArt: album.coverArt });
          }
      }
      
      const result = { hashtags, viralContent };
      await this.cacheManager.set(cacheKey, result, 300000); 
      return result;
  }

  async getActiveParties(): Promise<any[]> {
      const keys = await this.cacheManager.store.keys('party:*');
      if (!keys || keys.length === 0) return [];
      
      const parties = [];
      for (const key of keys) {
          const party = await this.cacheManager.get(key);
          if (party) parties.push(party);
      }
      return parties;
  }

  async terminateParty(partyId: string) {
      await this.cacheManager.del(`party:${partyId}`);
      return { success: true };
  }

  async getReportedComments() {
      return [
          { id: 'rpt-1', targetId: 'cmt-123', reason: 'Spam/Scam', status: 'pending', content: 'Free SHC here: scam.link', user: 'BadBot' },
          { id: 'rpt-2', targetId: 'cmt-456', reason: 'Harassment', status: 'pending', content: 'You are terrible', user: 'TrollUser' }
      ];
  }

  async resolveReport(reportId: string, action: 'DISMISS' | 'DELETE_CONTENT' | 'BAN_USER') {
      this.logger.log(`Admin resolved report ${reportId} with action ${action}`);
      return { success: true, action };
  }

  async getUsers(page = 1, limit = 50, search?: string) {
      const skip = (Math.max(1, page) - 1) * limit;
      const take = Math.min(100, limit);

      const where: Prisma.UserWhereInput = search ? {
          OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { id: { equals: search } }
          ]
      } : {};

      return this.prisma.user.findMany({ 
          where,
          skip,
          take,
          select: { 
              id: true, 
              name: true, 
              email: true, 
              role: true, 
              avatar: true, 
              createdAt: true,
              isBanned: true,
              kycStatus: true,
              sci: true,
              homeCountry: true,
              deviceAnchor: true,
              virtualShc: true,
              ghostIdentities: { select: { id: true, handle: true } }
          },
          orderBy: { createdAt: 'desc' }
      }); 
  }

  async updateUserStatus(userId: string, isBanned: boolean) {
      this.logger.log(`Admin updated user ${userId} banned status to ${isBanned}`);
      return this.prisma.user.update({ where: { id: userId }, data: { isBanned } });
  }

  async createManager(data: CreateManagerDto) {
      const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
      if (existing) throw new BadRequestException("Email already exists");

      const hashedPassword = await bcrypt.hash(data.password, 10);
      
      return this.prisma.user.create({
          data: {
              name: data.name,
              email: data.email,
              password: hashedPassword,
              role: 'manager',
              availableRoles: ['manager'],
              avatar: `https://ui-avatars.com/api/?name=${data.name}&background=333&color=fff`,
              isAuthenticated: false
          }
      });
  }

  async resetUserPassword(userId: string, newPass: string) {
      const hashedPassword = await bcrypt.hash(newPass, 10);
      this.logger.log(`Admin reset password for user ${userId}`);
      return this.prisma.user.update({
          where: { id: userId },
          data: { password: hashedPassword }
      });
  }

  async massUpdateUsersByAnchor(anchor: string, data: any) {
      return this.prisma.user.updateMany({
          where: { deviceAnchor: anchor },
          data: data
      });
  }

  async approveAlbum(id: string) {
      return this.prisma.album.update({ where: { id }, data: { status: 'APPROVED' } });
  }

  async rejectAlbum(id: string, reason: string) {
      return this.prisma.album.update({ where: { id }, data: { status: 'REJECTED', rejectionReason: reason } });
  }

  async getFlaggedSessions() {
      return [];
  }

  async invalidatePcidRange(rangeStart: string, rangeEnd: string) {
      return this.vaultService.invalidatePcidRange(rangeStart, rangeEnd);
  }

  async createSegment(title: string, order: number, placement: string = 'DASHBOARD') { 
    return this.prisma.segment.create({ 
        data: { title, order, placement, isActive: true, isAiCurated: false, type: 'MUSIC', layout: 'carousel' } 
    }); 
  }
  
  async updateSegment(id: string, data: any) { 
    const { items, ...scalarData } = data;
    await this.cacheManager.del(`storefront_layout_${scalarData.placement || 'DASHBOARD'}`);
    
    if (scalarData.isAiCurated) {
        await this.prisma.segmentItem.deleteMany({ where: { segmentId: id } });
    }

    const updated = await this.prisma.segment.update({ 
        where: { id }, 
        data: {
            title: scalarData.title,
            isAiCurated: scalarData.isAiCurated,
            placement: scalarData.placement,
            type: scalarData.type,
            layout: scalarData.layout,
            targetRegions: scalarData.targetRegions as Prisma.InputJsonValue
        } 
    }); 

    if (!scalarData.isAiCurated && items) {
        await this.prisma.segmentItem.deleteMany({ where: { segmentId: id } });
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            await this.prisma.segmentItem.create({
                data: {
                    segmentId: id,
                    order: i,
                    trackId: item.type === 'MUSIC' ? item.id : null,
                    albumId: item.type !== 'MUSIC' ? item.id : null
                }
            });
        }
    }

    return updated;
  }
  
  async addSegmentItem(segmentId: string, item: { type: string, targetId: string }) {
      const data: any = { segmentId, order: 0 };
      if (item.type === 'track') data.trackId = item.targetId;
      if (item.type === 'album') data.albumId = item.targetId;
      await this.cacheManager.del('storefront_layout_DASHBOARD');
      await this.cacheManager.del('storefront_layout_DISCOVER');
      return this.prisma.segmentItem.create({ data });
  }

  async getRevenuePools() {
    return this.prisma.territoryPool.findMany();
  }

  async createTerritory(data: any) {
      return this.prisma.territoryPool.create({ data });
  }

  async fundPool(amount: number, countryCode: string) {
      this.logger.log(`Admin funded pool ${countryCode} with ${amount}`);
      return this.prisma.territoryPool.update({
          where: { code: countryCode },
          data: { adRevenue: { increment: amount } }
      });
  }

  async updatePoolConfig(countryCode: string, data: any) {
      return this.prisma.territoryPool.update({
          where: { code: countryCode },
          data: { 
              splits: data.splits as Prisma.InputJsonValue,
              exchangeRate: data.exchangeRate,
              sweepFeePercent: data.sweepFeePercent,
              allowWeightedInjection: data.allowWeightedInjection,
              ticketCashbackPercent: data.ticketCashbackPercent,
              shieldPrice: data.shieldPrice,
              shieldDurationHours: data.shieldDurationHours,
              shieldCashbackPercent: data.shieldCashbackPercent,
              dayPassPrice: data.dayPassPrice,
              youtubeCpv: data.youtubeCpv
          }
      });
  }

  async getAiConfig() {
      return this.getSystemConfig().then((c: any) => c.aiConfig || {});
  }

  async updateAiConfig(config: any) {
      return this.prisma.systemConfig.update({
          where: { key: 'GLOBAL' },
          data: { aiConfig: config as Prisma.InputJsonValue }
      });
  }

  async createMarketItem(dto: any) {
      return this.prisma.marketItem.create({ data: dto });
  }

  async updateMarketItem(id: string, dto: any) {
      return this.prisma.marketItem.update({ where: { id }, data: dto });
  }

  async getPendingAlbums() { return this.prisma.album.findMany({ where: { status: 'PENDING' } }); }
  async takedownContent(id: string, reason: string) { return this.prisma.album.update({ where: { id }, data: { status: 'REJECTED' } }); }
  async searchLiveContent(q: string) { return this.prisma.album.findMany({ where: { title: { contains: q, mode: 'insensitive' } } }); }
  async getPendingAds() { return []; } 
  async getActiveAds() { return []; }
  async reviewAd(id: string, status: string) { return {}; }
  async getPromotionConfig() { return this.getSystemConfig().then((c: any) => c.promotionConfig || {}); }
  async updatePromotionConfig(config: any) { return this.updateSystemConfig({ promotionConfig: config } as any); }
  async getCodeAnalytics() { return {}; }
  async lookupPCID(pcid: string) { return {}; }
  async saveBarcodeConfig(tiers: any) { return this.updateSystemConfig({ barcodeConfig: tiers } as any); }
  async getPaymentProviders() { return []; }
  async updatePaymentProviders(providers: any) { return {}; }
  async getShcBoosts() { return []; }
  async addShcBoost(data: any) { return {}; }
  async removeShcBoost(id: string) { return {}; }
  async sendBroadcast(title: string, message: string, type: string) { return {}; }
  async getIncubators() { return []; }

  async getMarketRevenue() {
    const auditLogs = await this.prisma.revenueAuditLog.findMany({
        where: {
            revenueType: 'market_revenue'
        },
        select: {
            action: true,
            newValue: true,
            timestamp: true
        }
    });

    const grouped = auditLogs.reduce((acc, log) => {
        const region = log.action.replace('MARKET_INFLOW_', '').replace('MARKET_RESET_', '').replace('MARKET_DEDUCT_', '').replace('MARKET_EDIT_', '');
        
        if (!acc[region]) {
            acc[region] = {
                region,
                revenue: 0,
                currency: region === 'GLOBAL' ? 'USD' : 'LOCAL',
                lastAdjusted: log.timestamp
            };
        }
        
        acc[region].revenue += Number(log.newValue || 0);
        
        if (log.timestamp > acc[region].lastAdjusted) {
            acc[region].lastAdjusted = log.timestamp;
        }
        
        return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped);
  }
}
