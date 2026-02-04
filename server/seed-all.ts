import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

const COVER_ARTS = {
  albums: [
    "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1504898770365-14faca6a7320?w=400&h=400&fit=crop",
  ],
  audiobooks: [
    "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=400&fit=crop",
  ],
  movies: [
    "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=400&fit=crop",
    "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400&h=400&fit=crop",
  ],
};

async function seedAll() {
  console.log("🌱 Starting full seed (users + content)...\n");
  
  const passwordHash = await bcrypt.hash('shellff123', 10);
  
  // ========== 1. SEED USERS ==========
  console.log("👤 Seeding users...");
  const usersData = [
    { id: 'u-l1', email: 'alice@shellff.com', name: 'Alice', role: 'listener', availableRoles: ['listener'], homeCountry: 'US' },
    { id: 'u-admin', email: 'admin@shellff.com', name: 'Admin', role: 'admin', availableRoles: ['listener', 'creator', 'admin'], homeCountry: null },
    { id: 'creator-001', email: 'creator@shellff.com', name: 'Demo Creator', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100001', homeCountry: null },
    { id: 'u-c1', email: 'artist1@shellff.com', name: 'Cyberwave', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100002', homeCountry: null },
    { id: 'u-adebayo', email: 'adebayo@shellff.com', name: 'Adebayo', role: 'listener', availableRoles: ['listener'], homeCountry: 'NG', preferredEconomy: 'NGN' },
    { id: 'u-manager', email: 'manager@shellff.com', name: 'Senior Manager', role: 'manager', availableRoles: ['manager', 'listener'], homeCountry: null },
    { id: 'u-shop1', email: 'shop1@shellff.com', name: 'Vinyl Haven', role: 'shop', availableRoles: ['shop', 'listener'], homeCountry: null },
  ];
  
  for (const u of usersData) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      console.log(`  ✓ User ${u.email} already exists`);
      continue;
    }
    await prisma.user.create({
      data: {
        id: u.id,
        email: u.email,
        password: passwordHash,
        name: u.name,
        role: u.role,
        availableRoles: u.availableRoles,
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=00F5D4&color=000`,
        isEmailVerified: true,
        kycStatus: u.role === 'admin' ? 'verified' : 'unverified',
        sci: (u as any).sci || null,
        homeCountry: u.homeCountry || null,
        preferredEconomy: (u as any).preferredEconomy || null,
        virtualShc: '500',
        shcStatus: 'VIRTUAL',
        trustScore: 50,
      },
    });
    console.log(`  ✓ Created user ${u.email}`);
    
    await prisma.wallet.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        fiat: u.role === 'admin' ? 1000 : 10,
        shc: u.role === 'admin' ? 50000 : 100,
        purchasesBalance: 25,
        sol: 0,
        depositAddress: `MOCK-${u.id}-SOL`,
        encryptedPrivKey: 'mock-key',
      },
    });
  }
  console.log(`✅ Seeded ${usersData.length} users\n`);
  
  // ========== 2. SEED SYSTEM CONFIG ==========
  console.log("⚙️  Seeding system config...");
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
        albumFee: 4.99,
        singleFee: 1.99,
      },
      featureFlags: {
        s2e: true,
        registration: true,
        album_uploads: true,
        crypto_withdrawals: true,
        market: true,
        feed: true,
        patronage: true,
      },
      revenueConfig: { publishing: 0, barcode: 0 },
    },
  });
  console.log("✅ System config ready\n");
  
  // ========== 3. SEED CONTENT ==========
  console.log("📀 Seeding albums...");
  const creatorId = 'creator-001';
  
  const ALBUMS_DATA = [
    { title: "Midnight Echoes", artistName: "Luna Eclipse", genre: "Electronic", year: "2024" },
    { title: "Urban Legends", artistName: "Metro Beats", genre: "Hip-Hop", year: "2024" },
    { title: "Acoustic Dreams", artistName: "The Wanderers", genre: "Folk", year: "2023" },
    { title: "Neon Nights", artistName: "Synth Wave", genre: "Synthwave", year: "2024" },
    { title: "Soul Sessions", artistName: "Velvet Voice", genre: "R&B", year: "2024" },
    { title: "Afrobeat Rising", artistName: "Kofi Beats", genre: "Afrobeats", year: "2024" },
  ];
  
  const albumIds: string[] = [];
  for (let i = 0; i < ALBUMS_DATA.length; i++) {
    const data = ALBUMS_DATA[i];
    const existing = await prisma.album.findFirst({ where: { title: data.title, artistName: data.artistName } });
    if (existing) {
      albumIds.push(existing.id);
      continue;
    }
    const album = await prisma.album.create({
      data: {
        title: data.title,
        slug: data.title.toLowerCase().replace(/\s+/g, "-"),
        artistName: data.artistName,
        genre: data.genre,
        year: data.year,
        coverArt: COVER_ARTS.albums[i % COVER_ARTS.albums.length],
        status: "APPROVED",
        type: "ALBUM",
        creatorId,
        targetPools: ["GL"],
      },
    });
    albumIds.push(album.id);
    for (let t = 1; t <= 3; t++) {
      await prisma.track.create({
        data: {
          title: `${data.title} - Track ${t}`,
          slug: `${data.title.toLowerCase().replace(/\s+/g, "-")}-track-${t}`,
          artistName: data.artistName,
          albumId: album.id,
          duration: 180 + Math.floor(Math.random() * 120),
          genre: data.genre,
          audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
          albumArt: album.coverArt,
        },
      });
    }
  }
  console.log(`✅ Created ${albumIds.length} albums with tracks\n`);
  
  console.log("🎵 Seeding singles...");
  const SINGLES_DATA = [
    { title: "Electric Dreams", artistName: "Neon Pulse", genre: "Electronic", duration: 215 },
    { title: "City Lights", artistName: "Urban Flow", genre: "Hip-Hop", duration: 198 },
    { title: "Sunset Vibes", artistName: "Chill Masters", genre: "Lo-Fi", duration: 180 },
    { title: "Dance Floor", artistName: "DJ Spark", genre: "House", duration: 240 },
    { title: "Heartbeat", artistName: "Emotion", genre: "Pop", duration: 210 },
    { title: "Lagos Love", artistName: "Afro Queen", genre: "Afrobeats", duration: 225 },
  ];
  
  const singleAlbumIds: string[] = [];
  for (let i = 0; i < SINGLES_DATA.length; i++) {
    const data = SINGLES_DATA[i];
    const existing = await prisma.album.findFirst({ where: { title: data.title, type: "SINGLE" } });
    if (existing) {
      singleAlbumIds.push(existing.id);
      continue;
    }
    const coverArt = COVER_ARTS.albums[(i + 3) % COVER_ARTS.albums.length];
    const album = await prisma.album.create({
      data: {
        title: data.title,
        slug: data.title.toLowerCase().replace(/\s+/g, "-"),
        artistName: data.artistName,
        genre: data.genre,
        year: "2024",
        coverArt,
        status: "APPROVED",
        type: "SINGLE",
        creatorId,
        targetPools: ["GL"],
      },
    });
    singleAlbumIds.push(album.id);
    await prisma.track.create({
      data: {
        title: data.title,
        slug: data.title.toLowerCase().replace(/\s+/g, "-"),
        artistName: data.artistName,
        albumId: album.id,
        duration: data.duration,
        genre: data.genre,
        audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
        albumArt: coverArt,
      },
    });
  }
  console.log(`✅ Created ${singleAlbumIds.length} singles\n`);
  
  console.log("📚 Seeding audiobooks...");
  const AUDIOBOOKS_DATA = [
    { title: "The Future of Money", artistName: "Dr. Sarah Chen", narrator: "James Earl", genre: "Finance" },
    { title: "Web3 Revolution", artistName: "Mark Thompson", narrator: "Lisa Wang", genre: "Technology" },
    { title: "Mindful Success", artistName: "Ama Okonkwo", narrator: "Ama Okonkwo", genre: "Self-Help" },
    { title: "The Blockchain Chronicles", artistName: "Satoshi Dreams", narrator: "Alex Rivers", genre: "Technology" },
    { title: "African Entrepreneurship", artistName: "Chidi Amaechi", narrator: "Chidi Amaechi", genre: "Business" },
  ];
  
  const audiobookIds: string[] = [];
  for (let i = 0; i < AUDIOBOOKS_DATA.length; i++) {
    const data = AUDIOBOOKS_DATA[i];
    const existing = await prisma.album.findFirst({ where: { title: data.title, type: "AUDIOBOOK" } });
    if (existing) {
      audiobookIds.push(existing.id);
      continue;
    }
    const album = await prisma.album.create({
      data: {
        title: data.title,
        slug: data.title.toLowerCase().replace(/\s+/g, "-"),
        artistName: data.artistName,
        narrator: data.narrator,
        genre: data.genre,
        year: "2024",
        coverArt: COVER_ARTS.audiobooks[i % COVER_ARTS.audiobooks.length],
        status: "APPROVED",
        type: "AUDIOBOOK",
        creatorId,
        targetPools: ["GL"],
      },
    });
    audiobookIds.push(album.id);
    for (let c = 1; c <= 5; c++) {
      await prisma.track.create({
        data: {
          title: `Chapter ${c}`,
          slug: `${data.title.toLowerCase().replace(/\s+/g, "-")}-chapter-${c}`,
          artistName: data.artistName,
          albumId: album.id,
          duration: 600 + Math.floor(Math.random() * 300),
          genre: data.genre,
          audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
          albumArt: album.coverArt,
        },
      });
    }
  }
  console.log(`✅ Created ${audiobookIds.length} audiobooks\n`);
  
  console.log("🎬 Seeding movies...");
  const MOVIES_DATA = [
    { title: "Digital Frontier", artistName: "Nova Studios", director: "James Cameron", genre: "Sci-Fi" },
    { title: "The Last Beat", artistName: "Rhythm Films", director: "Ava DuVernay", genre: "Drama" },
    { title: "Nollywood Nights", artistName: "Lagos Pictures", director: "Kunle Afolayan", genre: "Drama" },
    { title: "Crypto Dreams", artistName: "Web3 Pictures", director: "David Fincher", genre: "Thriller" },
    { title: "The Sound of Tomorrow", artistName: "Future Films", director: "Denis Villeneuve", genre: "Sci-Fi" },
  ];
  
  const movieIds: string[] = [];
  for (let i = 0; i < MOVIES_DATA.length; i++) {
    const data = MOVIES_DATA[i];
    const existing = await prisma.album.findFirst({ where: { title: data.title, type: "MOVIE" } });
    if (existing) {
      movieIds.push(existing.id);
      continue;
    }
    const album = await prisma.album.create({
      data: {
        title: data.title,
        slug: data.title.toLowerCase().replace(/\s+/g, "-"),
        artistName: data.artistName,
        director: data.director,
        genre: data.genre,
        year: "2024",
        coverArt: COVER_ARTS.movies[i % COVER_ARTS.movies.length],
        status: "APPROVED",
        type: "MOVIE",
        videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        creatorId,
        targetPools: ["GL"],
      },
    });
    movieIds.push(album.id);
  }
  console.log(`✅ Created ${movieIds.length} movies\n`);
  
  // ========== 4. SEED SEGMENTS ==========
  console.log("📦 Seeding segments...");
  const existingSegments = await prisma.segment.count();
  if (existingSegments === 0) {
    await prisma.segmentItem.deleteMany({});
    await prisma.segment.deleteMany({});
    
    const segments = [
      { title: "Trending Albums", placement: "DASHBOARD", type: "MUSIC", items: albumIds },
      { title: "Hot Singles", placement: "DASHBOARD", type: "MUSIC", items: singleAlbumIds },
      { title: "Popular Audiobooks", placement: "DASHBOARD", type: "AUDIOBOOK", items: audiobookIds },
      { title: "Featured Movies", placement: "DASHBOARD", type: "MOVIE", items: movieIds },
      { title: "New Releases", placement: "DISCOVER", type: "MUSIC", items: [...albumIds, ...singleAlbumIds].slice(0, 6) },
      { title: "Top Charts", placement: "DISCOVER", type: "MUSIC", items: singleAlbumIds },
      { title: "Staff Picks", placement: "DISCOVER", type: "AUDIOBOOK", items: audiobookIds },
      { title: "Cinema Corner", placement: "DISCOVER", type: "MOVIE", items: movieIds },
    ];
    
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      const segment = await prisma.segment.create({
        data: {
          title: s.title,
          placement: s.placement,
          type: s.type,
          layout: "carousel",
          order: i,
          isActive: true,
        },
      });
      for (let j = 0; j < s.items.length; j++) {
        await prisma.segmentItem.create({
          data: { segmentId: segment.id, albumId: s.items[j], order: j },
        });
      }
    }
    console.log(`✅ Created ${segments.length} segments\n`);
  } else {
    console.log(`  ✓ Segments already exist (${existingSegments})\n`);
  }
  
  // ========== 5. SEED PATRONAGE LISTINGS ==========
  console.log("👑 Seeding patronage listings...");
  const existingListings = await prisma.patronageListing.count();
  if (existingListings === 0 && singleAlbumIds.length > 0) {
    const patronageListings = [
      { id: 'pl-seed-1', creatorId: 'creator-001', creatorName: 'Synth Wave', contentId: singleAlbumIds[0] || 'content-1', contentTitle: 'Neon Nights VIP', contentArt: COVER_ARTS.albums[0], poolCode: 'GL', featuredOnDiscover: true, featuredOrder: 1 },
      { id: 'pl-seed-2', creatorId: 'creator-001', creatorName: 'Luna Eclipse', contentId: singleAlbumIds[1] || 'content-2', contentTitle: 'Lunar Phases', contentArt: COVER_ARTS.albums[1], poolCode: 'GL', featuredOnDiscover: true, featuredOrder: 2 },
      { id: 'pl-seed-3', creatorId: 'creator-001', creatorName: 'Metro Beats', contentId: singleAlbumIds[2] || 'content-3', contentTitle: 'City Rhythms', contentArt: COVER_ARTS.albums[2], poolCode: 'GL', featuredOnDiscover: true, featuredOrder: 3 },
    ];
    
    for (const pl of patronageListings) {
      const existing = await prisma.patronageListing.findUnique({ where: { id: pl.id } });
      if (existing) continue;
      
      const listing = await prisma.patronageListing.create({
        data: {
          id: pl.id,
          creatorId: pl.creatorId,
          creatorName: pl.creatorName,
          contentId: pl.contentId,
          contentTitle: pl.contentTitle,
          contentArt: pl.contentArt,
          poolCode: pl.poolCode,
          currency: 'USD',
          status: 'ACTIVE',
          featuredOnDiscover: pl.featuredOnDiscover,
          featuredOrder: pl.featuredOrder,
        },
      });
      
      await prisma.patronageTier.createMany({
        data: [
          { id: `${pl.id}-tier-1`, listingId: listing.id, name: 'Bronze', price: 5, currency: 'USD', durationDays: 30, boosterDurationDays: 0, dailySkips: 5, isAdFree: false, miningMultiplier: 1.0, perkDescription: 'Access to exclusive content' },
          { id: `${pl.id}-tier-2`, listingId: listing.id, name: 'Gold', price: 15, currency: 'USD', durationDays: 30, boosterDurationDays: 7, dailySkips: 20, isAdFree: true, miningMultiplier: 1.5, perkDescription: 'Ad-free + bonus mining' },
        ],
      });
    }
    console.log(`✅ Created ${patronageListings.length} patronage listings with tiers\n`);
  } else {
    console.log(`  ✓ Patronage listings already exist (${existingListings})\n`);
  }
  
  console.log("🎉 Full seed complete!");
}

seedAll()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
