




import { Injectable, NotFoundException, Logger, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private prisma: PrismaService) {}

  async findOne(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async createUser(data: any) {
    return this.prisma.user.create({ data });
  }

  // New method for Public Profile
  async getPublicProfile(idOrHandle: string) {
      // Determine if query is handle or ID
      const query = idOrHandle.startsWith('@') ? { handle: idOrHandle } : { id: idOrHandle };

      const user = await this.prisma.user.findUnique({
          where: query,
          select: {
              id: true,
              name: true,
              role: true,
              avatar: true,
              sci: true,
              handle: true
              // In real schema, add bio/coverImage/genres to User or related profile
              // Returning mock enrichments for now if schema fields missing
          }
      });

      if (!user) throw new NotFoundException('User not found');

      // Return public data
      return {
          id: user.id,
          name: user.name,
          handle: user.handle,
          role: user.role,
          avatar: user.avatar,
          sci: user.sci,
          // Placeholder enrichments until schema update
          bio: user.role === 'creator' ? 'Artist on Shellff' : undefined,
          verified: !!user.sci,
          genres: user.role === 'creator' ? ['Electronic', 'Pop'] : undefined, 
          coverImage: user.role === 'creator' ? `https://ui-avatars.com/api/?name=${user.name}&background=121212&color=fff&size=512` : undefined
      };
  }

  async checkHandleAvailability(handle: string) {
      if (!handle.startsWith('@')) handle = '@' + handle;
      
      // Check both User and GhostIdentity tables for uniqueness
      const [userExists, ghostExists] = await Promise.all([
          this.prisma.user.findUnique({ where: { handle } }),
          this.prisma.ghostIdentity.findUnique({ where: { handle } })
      ]);

      return { available: !userExists && !ghostExists };
  }

  // Updated to handle both content prefs and privacy
  async updatePreferences(userId: string, prefs: any, privacy?: any) {
      const updateData: any = {};
      if (prefs) updateData.contentPreferences = prefs;
      if (privacy) updateData.privacySettings = privacy;
      
      return this.prisma.user.update({
          where: { id: userId },
          data: updateData
      });
  }
  
  async updateProfile(user: any) {
      // Handle check for uniqueness if changing handle
      if (user.handle) {
          const { available } = await this.checkHandleAvailability(user.handle);
          // If available is false, we must verify if it belongs to *this* user already
          if (!available) {
               const existing = await this.prisma.user.findUnique({ where: { handle: user.handle } });
               if (existing && existing.id !== user.id) {
                   throw new ConflictException(`Handle ${user.handle} is taken.`);
               }
               // Check ghost conflict
               const ghost = await this.prisma.ghostIdentity.findUnique({ where: { handle: user.handle } });
               if (ghost) throw new ConflictException(`Handle ${user.handle} is taken by a reserved identity.`);
          }
      }

      return this.prisma.user.update({
          where: { id: user.id },
          data: {
              name: user.name,
              handle: user.handle
              // bio etc if in schema
          }
      });
  }
  
  // --- Ghost Identity Management ---
  
  async createGhostIdentity(userId: string, data: { handle: string, displayName: string, avatar: string }) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      
      // Check Patron Status
      // Assuming patronage is stored as JSON or relation. Based on types, it's JSON in schema.
      const patronage = user.patronage as any;
      if (!patronage?.isActivePatron) {
          throw new ForbiddenException('Only active Patrons can create Ghost Identities.');
      }

      // Check System Limit
      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
      const ghostConfig = (config as any)?.ghostConfig || { maxPerUser: 2 };
      
      const currentCount = await this.prisma.ghostIdentity.count({ where: { userId } });
      if (currentCount >= ghostConfig.maxPerUser) {
          throw new ForbiddenException(`Ghost limit reached (Max ${ghostConfig.maxPerUser}). Delete one to create new.`);
      }

      // Validate Handle
      let handle = data.handle;
      if (!handle.startsWith('@')) handle = '@' + handle;
      const { available } = await this.checkHandleAvailability(handle);
      if (!available) throw new ConflictException(`Handle ${handle} is already taken.`);

      return this.prisma.ghostIdentity.create({
          data: {
              userId,
              handle,
              displayName: data.displayName,
              avatar: data.avatar,
              isDefault: false
          }
      });
  }

  async getGhostIdentities(userId: string) {
      return this.prisma.ghostIdentity.findMany({ where: { userId } });
  }

  async deleteGhostIdentity(userId: string, ghostId: string) {
      const ghost = await this.prisma.ghostIdentity.findUnique({ where: { id: ghostId } });
      if (!ghost || ghost.userId !== userId) throw new NotFoundException('Identity not found');
      
      return this.prisma.ghostIdentity.delete({ where: { id: ghostId } });
  }

  async setGhostDefault(userId: string, ghostId: string) {
      await this.prisma.$transaction([
          // Reset all
          this.prisma.ghostIdentity.updateMany({
              where: { userId },
              data: { isDefault: false }
          }),
          // Set new
          this.prisma.ghostIdentity.update({
              where: { id: ghostId },
              data: { isDefault: true }
          })
      ]);
      return { success: true };
  }

  /**
   * Provision local market extensions (purchases, earnings, tickets).
   * This is ADDITIVE - Global USD wallets are never removed.
   */
  async setupLocalWallets(userId: string, currency: string, countryCode: string) {
      const user = await this.prisma.user.findUnique({ 
          where: { id: userId },
          include: { wallet: true }
      });
      if (!user) throw new NotFoundException('User not found');

      const wallet = user.wallet;
      const currentLocals = (wallet.localBalances as Record<string, any>) || {};
      
      // 1. Initialize Local Balances in Wallet (Earnings & Purchases)
      // We add a 'purchases' key inside the local currency object for region-specific deposits
      if (!currentLocals[currency]) {
          currentLocals[currency] = { available: 0, locked: 0, purchases: 0 };
      }

      await this.prisma.wallet.update({
          where: { id: wallet.id },
          data: { 
              localBalances: currentLocals as Prisma.InputJsonValue,
              // Permanently anchor the user to this country to prevent pool hopping via VPN
              user: { update: { homeCountry: countryCode } }
          }
      });

      // 2. Initialize Local Entry in Ticket Wallet
      const ticketWallet = (user.ticketWallet as Record<string, any>) || { balance: 0, localBalances: {} };
      const currentTicketLocals = ticketWallet.localBalances || {};
      
      if (!currentTicketLocals[currency]) {
          currentTicketLocals[currency] = 0;
      }

      const updatedTicketWallet = { ...ticketWallet, localBalances: currentTicketLocals };

      await this.prisma.user.update({
          where: { id: userId },
          data: { 
              preferredEconomy: currency, // Set as default for new streams
              ticketWallet: updatedTicketWallet as Prisma.InputJsonValue
          }
      });

      this.logger.log(`Provisioned Local ${currency} Market for user ${userId}`);
      return { success: true, economy: currency, country: countryCode };
  }

  async adjustTrustScore(userId: string, amount: number, reason: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) return;
      const newScore = Math.min(100, Math.max(0, (user.trustScore || 50) + amount));
      return this.prisma.user.update({
          where: { id: userId },
          data: { trustScore: newScore }
      });
  }

  async getActiveSessions(userId: string) {
      return this.prisma.session.findMany({
          where: { userId },
          orderBy: { lastActive: 'desc' }
      });
  }

  async revokeSession(userId: string, sessionId: string) {
      return this.prisma.session.deleteMany({
          where: { id: sessionId, userId }
      });
  }

  async checkDeviceFingerprint(userId: string, fp: any) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) return { match: true };
      if (!user.deviceAnchor) return { match: true, firstDevice: true };
      const match = user.deviceAnchor === fp.hash;
      return { match, score: match ? 1.0 : 0.6 };
  }

  async bindDeviceAnchor(userId: string, fp: any) {
      const newFp = {
          id: `fp-${Date.now()}`,
          hash: fp.hash,
          platform: fp.platform || 'Unknown',
          cores: fp.cores || 0,
          resolution: fp.resolution || '0x0',
          browser: fp.browser || 'Unknown',
          lastUsed: new Date().toISOString(),
          isAnchor: true
      };
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const currentFps = (user?.fingerprints as any[]) || [];
      const updatedFps = currentFps.map(f => ({ ...f, isAnchor: false }));
      updatedFps.push(newFp);
      
      return this.prisma.user.update({
          where: { id: userId },
          data: {
              deviceAnchor: fp.hash,
              fingerprints: updatedFps as Prisma.InputJsonValue
          }
      });
  }

  async validateGeoConsistency(userId: string, location: any) {
      return { consistent: true };
  }

  async clearDeviceAnchor(userId: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      const currentFps = (user.fingerprints as any[]) || [];
      const updatedFps = currentFps.map(f => ({ ...f, isAnchor: false }));
      
      return this.prisma.user.update({
          where: { id: userId },
          data: {
              deviceAnchor: null,
              fingerprints: updatedFps as Prisma.InputJsonValue
          }
      });
  }

  async unlockHomeCountry(userId: string) {
      return this.prisma.user.update({
          where: { id: userId },
          data: { homeCountry: null }
      });
  }
}
