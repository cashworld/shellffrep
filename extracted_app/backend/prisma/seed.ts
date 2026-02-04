
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // 1. System Config
  await prisma.systemConfig.upsert({
    where: { key: 'GLOBAL' },
    update: {},
    create: {
      key: 'GLOBAL',
      s2eConfig: {
        enabled: true,
        ratePerStream: 0.5,
        dailyCap: 50,
        minDuration: 30,
        creatorRatePerStream: 1.0,
        adminFeePercent: 5,
        publishingFee: 4.99, // Kept for legacy fallback
        albumFee: 4.99,
        singleFee: 1.99
      },
      featureFlags: {
        s2e: true,
        registration: true,
        album_uploads: true,
        crypto_withdrawals: true,
        market: false, // Defaulted to off
        feed: true
      },
      revenueConfig: {
        publishing: 0,
        barcode: 0
      }
    },
  });

  const passwordHash = await bcrypt.hash('password123', 10);

  // 2. Seed Users
  const users = [
      { id: 'u-admin', email: 'admin@shellff.com', name: 'Super Admin', role: 'admin', balance: { shc: 50000, fiat: 5000, purchasesBalance: 1000 } },
      { id: 'u-c1', email: 'artist1@shellff.com', name: 'Cyberwave', role: 'creator', balance: { shc: 1250.5, fiat: 150, purchasesBalance: 25 }, sci: 'SCI-88291' },
      { id: 'u-c2', email: 'artist2@shellff.com', name: 'BlockBeats', role: 'creator', balance: { shc: 500, fiat: 82.2, purchasesBalance: 10 }, sci: 'SCI-11029' },
      { id: 'u-l1', email: 'alice@shellff.com', name: 'Alice', role: 'listener', balance: { shc: 150, fiat: 1.5, purchasesBalance: 10.01 } },
      { id: 'u-l2', email: 'bob@shellff.com', name: 'Bob', role: 'listener', balance: { shc: 12.5, fiat: 0, purchasesBalance: 0 } },
      
      // New System Creators for Patronage
      { id: 'u-c3', email: 'lofi@shellff.com', name: 'Lofi Girl', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-LOFI' },
      { id: 'u-c4', email: 'rockers@shellff.com', name: 'The Rockers', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-ROCK' },
      { id: 'u-c5', email: 'jazz@shellff.com', name: 'Jazz Cats', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-JAZZ' },
      { id: 'u-c6', email: 'trap@shellff.com', name: 'Trap King', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-TRAP' },
      { id: 'u-c7', email: 'pop@shellff.com', name: 'Pop Diva', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-POP' },
      { id: 'u-c8', email: 'indie@shellff.com', name: 'Indie Souls', role: 'creator', balance: { shc: 0, fiat: 0, purchasesBalance: 0 }, sci: 'SCI-INDIE' },
      
      // New NG Listener
      { id: 'u-adebayo', email: 'adebayo@shellff.com', name: 'Adebayo', role: 'listener', balance: { shc: 0, fiat: 0, purchasesBalance: 10, localNGN: 10000 }, homeCountry: 'NG', preferredEconomy: 'NGN' }
  ];

  for (const u of users) {
      const user = await prisma.user.upsert({
          where: { email: u.email },
          update: {},
          create: {
              id: u.id,
              email: u.email,
              password: passwordHash,
              name: u.name,
              role: u.role,
              availableRoles: u.role === 'admin' ? ['listener', 'creator', 'admin'] : u.role === 'creator' ? ['listener', 'creator'] : ['listener'],
              avatar: `https://ui-avatars.com/api/?name=${u.name}&background=random`,
              isEmailVerified: true,
              kycStatus: u.role === 'admin' ? 'verified' : 'pending',
              sci: u.sci || null,
              homeCountry: u.homeCountry || null,
              preferredEconomy: u.preferredEconomy || null
          }
      });

      const localBalances = {};
      if (u.balance.localNGN) {
          localBalances['NGN'] = { available: 0, locked: 0, purchases: u.balance.localNGN };
      }

      await prisma.wallet.upsert({
          where: { userId: user.id },
          update: { localBalances: localBalances as any },
          create: {
              userId: user.id,
              fiat: u.balance.fiat,
              shc: u.balance.shc,
              purchasesBalance: u.balance.purchasesBalance,
              sol: 0,
              depositAddress: `MOCK-${u.name.toUpperCase()}-SOL`,
              encryptedPrivKey: 'mock-key',
              localBalances: localBalances as any
          }
      });
  }

  // 3. Seed Patronage Listings (Hardcoded)
  const listings = [
      {
          creatorId: 'u-c1', creatorName: 'Cyberwave', contentId: 'a1', contentTitle: 'Neon Nights VIP',
          contentArt: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=800&q=80',
          poolCode: 'GL', currentRevenue: 1250, currency: 'USD', status: 'ACTIVE',
          tiers: [
              { name: 'Bronze', price: 5, currency: 'USD', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.0 },
              { name: 'Gold', price: 25, currency: 'USD', durationDays: 30, boosterDurationDays: 30, dailySkips: -1, isAdFree: true, miningMultiplier: 1.5 }
          ]
      },
      {
          creatorId: 'u-c2', creatorName: 'BlockBeats', contentId: 'a2', contentTitle: 'Genesis Block Founders',
          contentArt: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=800&q=80',
          poolCode: 'GL', currentRevenue: 4500, currency: 'USD', status: 'ACTIVE',
          tiers: [
               { name: 'Silver', price: 10, currency: 'USD', durationDays: 30, boosterDurationDays: 30, dailySkips: 100, isAdFree: true, miningMultiplier: 1.2 }
          ]
      },
      // ... Existing Global Listings ...
      
      // NEW NIGERIAN LISTINGS
      {
          creatorId: 'u-c3', creatorName: 'Odogwu Vibes', contentId: 'ng-1', contentTitle: 'Lagos Heat',
          contentArt: 'https://images.unsplash.com/photo-1533174072545-e8d4aa97edf9?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 50000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Street', price: 1500, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.1 },
              { name: 'Boss', price: 5000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: -1, isAdFree: true, miningMultiplier: 1.5 }
          ]
      },
      {
          creatorId: 'u-c4', creatorName: 'Afro Soul', contentId: 'ng-2', contentTitle: 'Soul Sessions',
          contentArt: 'https://images.unsplash.com/photo-1619983081563-430f63602796?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 25000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Fan', price: 1000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 20, isAdFree: true, miningMultiplier: 1.0 }
          ]
      },
      {
          creatorId: 'u-c5', creatorName: 'Naija Beats', contentId: 'ng-3', contentTitle: 'Club Anthems',
          contentArt: 'https://images.unsplash.com/photo-1525362081669-2b476bb628c3?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 75000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'VIP', price: 3000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 100, isAdFree: true, miningMultiplier: 1.3 }
          ]
      },
      {
          creatorId: 'u-c6', creatorName: 'Alte Crew', contentId: 'ng-4', contentTitle: 'Underground',
          contentArt: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 10000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Basic', price: 500, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 10, isAdFree: true, miningMultiplier: 1.0 }
          ]
      },
      {
          creatorId: 'u-c7', creatorName: 'Highlife Kings', contentId: 'ng-5', contentTitle: 'Classic Vibes',
          contentArt: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 30000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Chief', price: 2000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.2 }
          ]
      },
      {
          creatorId: 'u-c8', creatorName: 'Gospel Voices', contentId: 'ng-6', contentTitle: 'Sunday Service',
          contentArt: 'https://images.unsplash.com/photo-1438232992991-995b7058bbb3?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 40000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Supporter', price: 1000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.1 }
          ]
      },
      {
          creatorId: 'u-c1', creatorName: 'Fuji Masters', contentId: 'ng-7', contentTitle: 'Street Rhythm',
          contentArt: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 15000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Fan', price: 800, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 20, isAdFree: true, miningMultiplier: 1.0 }
          ]
      },
      {
          creatorId: 'u-c2', creatorName: 'Rap Nation', contentId: 'ng-8', contentTitle: 'Bars & Flow',
          contentArt: 'https://images.unsplash.com/photo-1598387993441-a364f854c3e1?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 60000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Premium', price: 4000, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: -1, isAdFree: true, miningMultiplier: 1.4 }
          ]
      },
      {
          creatorId: 'u-c3', creatorName: 'Afro Pop', contentId: 'ng-9', contentTitle: 'Chart Toppers',
          contentArt: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 90000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Superfan', price: 2500, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 100, isAdFree: true, miningMultiplier: 1.3 }
          ]
      },
      {
          creatorId: 'u-c4', creatorName: 'Piano Gang', contentId: 'ng-10', contentTitle: 'Amapiano Mix',
          contentArt: 'https://images.unsplash.com/photo-1493225255756-d9584f8606e9?auto=format&fit=crop&w=800&q=80',
          poolCode: 'NG', currentRevenue: 55000, currency: 'NGN', status: 'ACTIVE',
          tiers: [
              { name: 'Groove', price: 1500, currency: 'NGN', durationDays: 30, boosterDurationDays: 30, dailySkips: 50, isAdFree: true, miningMultiplier: 1.2 }
          ]
      }
  ];

  for (const l of listings) {
      const existing = await prisma.patronageListing.findFirst({ where: { contentTitle: l.contentTitle } });
      
      if (!existing) {
          await prisma.patronageListing.create({
              data: {
                  creatorId: l.creatorId,
                  creatorName: l.creatorName,
                  contentId: l.contentId,
                  contentTitle: l.contentTitle,
                  contentArt: l.contentArt,
                  poolCode: l.poolCode,
                  currentRevenue: l.currentRevenue,
                  currency: l.currency,
                  status: 'ACTIVE',
                  // Mock preview URL (Generic MP4)
                  previewUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 
                  tiers: {
                      create: l.tiers
                  }
              }
          });
      }
  }

  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    (process as any).exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
