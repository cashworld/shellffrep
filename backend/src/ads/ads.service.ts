
import { Injectable, BadRequestException, NotFoundException, Logger, Inject } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Prisma } from '@prisma/client';

@Injectable()
export class AdsService {
  private readonly logger = new Logger(AdsService.name);

  constructor(
      private prisma: PrismaService,
      @Inject(CACHE_MANAGER) private cacheManager: Cache
  ) {}

  async getProfile(userId: string) {
    return this.prisma.advertiserProfile.findUnique({ where: { userId } });
  }

  async createProfile(userId: string, data: any) {
    return this.prisma.advertiserProfile.create({
      data: {
        userId,
        businessName: data.businessName,
        industry: data.industry,
        primaryTerritory: data.primaryTerritory,
        kycStatus: 'unverified',
        status: 'ACTIVE'
      }
    });
  }

  async getCampaigns(userId: string) {
    const profile = await this.prisma.advertiserProfile.findUnique({ where: { userId } });
    if (!profile) return [];
    return this.prisma.campaign.findMany({
      where: { advertiserId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: { adSets: true, creatives: true }
    });
  }

  async createCampaign(userId: string, dto: any) {
    const profile = await this.prisma.advertiserProfile.findUnique({ 
        where: { userId },
        include: { user: { include: { wallet: true } } }
    });

    if (!profile) throw new BadRequestException('Not an advertiser');

    const wallet = profile.user.wallet;
    const totalBudget = dto.budget.total;
    const currency = dto.budget.currency || 'USD';

    // 1. DYNAMIC WALLET DEDUCTION
    await this.prisma.$transaction(async (tx) => {
        if (currency === 'USD') {
            if (Number(wallet.purchasesBalance) < totalBudget) throw new BadRequestException('Insufficient USD Purchases Balance');
            await tx.wallet.update({
                where: { id: wallet.id },
                data: { purchasesBalance: { decrement: totalBudget } }
            });
        } else {
            const locals = (wallet.localBalances as any) || {};
            if (!locals[currency] || locals[currency].purchases < totalBudget) {
                throw new BadRequestException(`Insufficient ${currency} Purchases Balance`);
            }
            locals[currency].purchases -= totalBudget;
            await tx.wallet.update({
                where: { id: wallet.id },
                data: { localBalances: locals as Prisma.InputJsonValue }
            });
        }

        // 2. FINANCIAL ROUTING (70/30 & Pools)
        // Identify target region from ad sets
        const targetRegion = dto.adSets?.[0]?.locations?.[0] || 'GLOBAL';
        const config = await tx.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
        const incubatorSplit = (config?.usdS2eConfig as any)?.incubatorSplitPercent || 30;

        const pool = await tx.territoryPool.findUnique({ where: { code: targetRegion } });

        if (targetRegion === 'GLOBAL' || targetRegion === 'Global') {
             // Scenario A: Global Target -> 100% to Global Pool
             await tx.systemConfig.update({
                where: { key: 'GLOBAL' },
                data: { 
                    usdS2eConfig: { 
                        ...(config?.usdS2eConfig as any), 
                        poolBalance: ((config?.usdS2eConfig as any)?.poolBalance || 0) + totalBudget 
                    } as Prisma.InputJsonValue 
                }
            });
            this.logger.log(`Ad Spend Inflow: ${totalBudget} USD to Global Pool`);
        } else if (pool && pool.status === 'OPEN') {
            // Scenario B: Active Local Market -> 100% to Local Pool
            await tx.territoryPool.update({
                where: { code: pool.code },
                data: { adRevenue: { increment: totalBudget } }
            });
            this.logger.log(`Ad Spend Inflow: ${totalBudget} ${currency} to ${pool.country} Pool`);
        } else {
            // Scenario C: Incubator / Inactive -> 70/30 Split
            const reserveShare = totalBudget * (incubatorSplit / 100);
            const globalShare = totalBudget - reserveShare;

            await tx.systemConfig.update({
                where: { key: 'GLOBAL' },
                data: { 
                    usdS2eConfig: { 
                        ...(config?.usdS2eConfig as any), 
                        poolBalance: ((config?.usdS2eConfig as any)?.poolBalance || 0) + globalShare 
                    } as Prisma.InputJsonValue 
                }
            });

            await tx.territoryIncubator.upsert({
                where: { countryCode: targetRegion },
                update: { reserveBalance: { increment: reserveShare } },
                create: { 
                    countryCode: targetRegion, 
                    countryName: targetRegion,
                    reserveBalance: reserveShare,
                    status: 'INCUBATING',
                    seedThreshold: 5000,
                    investorCount: 1,
                    listenerDensity: 0
                }
            });
            this.logger.log(`Ad Spend Incubator Split: ${globalShare} Global / ${reserveShare} ${targetRegion} Reserve`);
        }

        // 3. Create record
        return tx.campaign.create({
            data: {
                advertiserId: profile.id,
                name: dto.name,
                objective: dto.objective,
                format: dto.format,
                videoUrl: dto.videoUrl, // YouTube Special URL
                status: 'PENDING',
                budget: { ...dto.budget, spent: 0 } as Prisma.InputJsonValue,
                adSets: { create: dto.adSets }, 
                creatives: { create: dto.creatives }
            }
        });
    });
  }

  async trackEvent(campaignId: string, type: 'IMPRESSION' | 'CLICK' | 'VIEW' | 'STREAM') {
      const campaign = await this.prisma.campaign.findUnique({ 
          where: { id: campaignId },
          include: { adSets: true }
      });
      if (!campaign || campaign.status !== 'ACTIVE') return;

      let cost = 0;
      const metrics: any = (campaign.metrics as any) || { impressions: 0, clicks: 0, streams: 0, cost: 0 };
      
      // Determine Cost
      if (type === 'VIEW' && campaign.objective === 'YOUTUBE_VIEW') {
          const location = (campaign.adSets[0]?.locations as string[])?.[0] || 'GLOBAL';
          let cpv = 0.02; // Default Global
          if (location !== 'GLOBAL') {
              const pool = await this.prisma.territoryPool.findUnique({ where: { code: location } });
              if (pool && pool.youtubeCpv) {
                  cpv = Number(pool.youtubeCpv);
              }
          }
          cost = cpv;
          metrics.streams = (metrics.streams || 0) + 1; // Map View to Streams/Conversions count
      } else if (type === 'IMPRESSION') {
          metrics.impressions = (metrics.impressions || 0) + 1;
      } else if (type === 'CLICK') {
          metrics.clicks = (metrics.clicks || 0) + 1;
      }

      const newSpent = Number((campaign.budget as any).spent || 0) + cost;
      const totalBudget = Number((campaign.budget as any).total || 0);

      const budget: any = campaign.budget;
      const updateData: any = {
          metrics: { ...metrics, cost: (metrics.cost || 0) + cost } as Prisma.InputJsonValue,
          budget: { ...budget, spent: newSpent } as Prisma.InputJsonValue
      };

      if (newSpent >= totalBudget) {
          updateData.status = 'COMPLETED';
      }
      
      await this.prisma.campaign.update({
          where: { id: campaignId },
          data: updateData
      });
      
      return { success: true };
  }

  // --- Decision Engine Waterfall ---

  async getAdDecision(targeting: { genre?: string, location?: string, format?: string }): Promise<any> {
      const userCountry = targeting.location || 'GLOBAL';
      const requestedFormat = targeting.format;

      // 1. Check Internal Active Campaigns
      const activeCampaigns = await this.prisma.campaign.findMany({
          where: { status: 'ACTIVE' },
          include: { adSets: true, creatives: true }
      });

      // Bucket 1: YouTube Special (High Value) - Priority for Volition
      const ytCampaigns = activeCampaigns.filter(c => c.objective === 'YOUTUBE_VIEW');
      
      if (requestedFormat === 'VIDEO') {
          // If specifically asking for video (e.g. Volition), prioritize YT campaigns
          const match = ytCampaigns.find(c => 
              c.adSets.some(set => (set.locations as string[])?.includes(userCountry) || set.locations.includes('GLOBAL'))
          );
          if (match) return this.mapDecision(match);
          // If no video, don't fall back to audio if video explicitly requested
          return null; 
      }

      // Bucket 2: Standard Ads
      const standardCampaigns = activeCampaigns.filter(c => c.objective !== 'YOUTUBE_VIEW');

      // Waterfall Step 3: Local Standard
      const localStandard = standardCampaigns.find(c => 
          c.adSets.some(set => (set.locations as string[])?.includes(userCountry))
      );
      if (localStandard) return this.mapDecision(localStandard);

      // Waterfall Step 4: Global Standard
      const globalStandard = standardCampaigns.find(c => 
          c.adSets.some(set => (set.locations as string[])?.includes('GLOBAL') || !set.locations || set.locations.length === 0)
      );
      if (globalStandard) return this.mapDecision(globalStandard);

      // Waterfall Step 5: Google Ads Backfill (Phase 1)
      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
      const adsConfig = config?.adsConfig as any;
      
      if (adsConfig?.enabled) {
          // Construct VAST URL (IMA)
          // Use stored tag or construct default from IDs
          const vastUrl = adsConfig.vastTagUrl || `https://pubads.g.doubleclick.net/gampad/ads?iu=${adsConfig.adUnitPathAudio}&sz=1x1&gdfp_req=1&env=vp&output=vast&unviewed_position_start=1&url=[referrer_url]&correlator=[timestamp]`;
          
          return {
              id: 'google-backfill',
              title: 'Sponsored Advertisement',
              assetUrl: '', // No direct asset for IMA, client handles via SDK
              clickUrl: '',
              type: 'GOOGLE_IMA',
              vastTag: vastUrl
          };
      }

      // Waterfall Step 6: House Ad / Incubator Miss Logic
      if (userCountry !== 'GLOBAL') {
          // Log missed opportunity for incubator stats
          await this.prisma.territoryIncubator.upsert({
              where: { countryCode: userCountry },
              update: { 
                  listenerDensity: { increment: 1 },
                  missedOpportunities: { increment: 1 } 
              }, 
              create: {
                  countryCode: userCountry,
                  countryName: userCountry,
                  reserveBalance: 0,
                  status: 'INCUBATING',
                  seedThreshold: 5000,
                  investorCount: 0,
                  listenerDensity: 1,
                  missedOpportunities: 1
              }
          });
      }

      return {
          id: 'house-ad-1',
          title: 'Shellff Premium',
          assetUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 
          isHouse: true
      };
  }

  private mapDecision(campaign: any) {
      const creative = campaign.creatives[0];
      return {
          id: campaign.id,
          title: creative.title,
          assetUrl: campaign.videoUrl || creative.assetUrl, 
          clickUrl: creative.clickUrl,
          format: campaign.format
      };
  }

  // --- Helper for Native Injections ---
  async getPromotedInjection(userId: string, currentCategory: string, genre?: string) {
      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
      const promoConfig = (config?.promotionConfig as any) || { allowCategoryMixture: false, dailyMixtureCap: 1, strictGenreMatching: true };

      const mixtureKey = `user:${userId}:mixture_count`;
      const encounterCount = await this.cacheManager.get<number>(mixtureKey) || 0;
      
      const canMix = promoConfig.allowCategoryMixture && encounterCount < promoConfig.dailyMixtureCap;

      const creatives = await this.prisma.adCreative.findMany({
          where: {
              promotedContentId: { not: null },
              campaign: {
                  status: 'ACTIVE',
                  objective: 'STREAMS'
              }
          },
          include: { campaign: { include: { adSets: true } } }
      });

      if (creatives.length === 0) return null;

      let filtered = [];
      const categorizedCreatives = await Promise.all(creatives.map(async (c) => {
          const track = await this.prisma.track.findUnique({ where: { id: c.promotedContentId! } });
          if (!track) return null;
          let itemCategory = 'MUSIC';
          if (track.genre === 'Audiobook') itemCategory = 'AUDIOBOOK';
          if (track.genre === 'Movie') itemCategory = 'MOVIE';
          return { creative: c, category: itemCategory, track };
      })).then(results => results.filter(Boolean) as any[]);

      if (canMix) {
          filtered = categorizedCreatives;
      } else {
          filtered = categorizedCreatives.filter(cc => cc.category === currentCategory);
      }

      if (filtered.length === 0) return null;

      const winner = filtered[Math.floor(Math.random() * filtered.length)];
      if (winner.category !== currentCategory) {
          await this.cacheManager.set(mixtureKey, encounterCount + 1, 86400 * 1000); 
      }
      
      return { ...winner.track, isPromoted: true };
  }

  async getPendingAdmin() {
      return this.prisma.campaign.findMany({
          where: { status: 'PENDING' },
          include: { advertiser: true, creatives: true }
      });
  }

  async processReview(id: string, action: string, reason: string) {
      return this.prisma.campaign.update({
          where: { id },
          data: { status: action === 'APPROVE' ? 'ACTIVE' : 'REJECTED' }
      });
  }

  async getIncubators() {
      return this.prisma.territoryIncubator.findMany({ orderBy: { reserveBalance: 'desc' } });
  }
}
