import { PrismaClient } from "@prisma/client";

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

const ALBUMS_DATA = [
  { title: "Midnight Echoes", artistName: "Luna Eclipse", genre: "Electronic", year: "2024" },
  { title: "Urban Legends", artistName: "Metro Beats", genre: "Hip-Hop", year: "2024" },
  { title: "Acoustic Dreams", artistName: "The Wanderers", genre: "Folk", year: "2023" },
  { title: "Neon Nights", artistName: "Synth Wave", genre: "Synthwave", year: "2024" },
  { title: "Soul Sessions", artistName: "Velvet Voice", genre: "R&B", year: "2024" },
  { title: "Afrobeat Rising", artistName: "Kofi Beats", genre: "Afrobeats", year: "2024" },
];

const SINGLES_DATA = [
  { title: "Electric Dreams", artistName: "Neon Pulse", genre: "Electronic", duration: 215 },
  { title: "City Lights", artistName: "Urban Flow", genre: "Hip-Hop", duration: 198 },
  { title: "Sunset Vibes", artistName: "Chill Masters", genre: "Lo-Fi", duration: 180 },
  { title: "Dance Floor", artistName: "DJ Spark", genre: "House", duration: 240 },
  { title: "Heartbeat", artistName: "Emotion", genre: "Pop", duration: 210 },
  { title: "Lagos Love", artistName: "Afro Queen", genre: "Afrobeats", duration: 225 },
];

const AUDIOBOOKS_DATA = [
  { title: "The Future of Money", artistName: "Dr. Sarah Chen", narrator: "James Earl", genre: "Finance" },
  { title: "Web3 Revolution", artistName: "Mark Thompson", narrator: "Lisa Wang", genre: "Technology" },
  { title: "Mindful Success", artistName: "Ama Okonkwo", narrator: "Ama Okonkwo", genre: "Self-Help" },
  { title: "The Blockchain Chronicles", artistName: "Satoshi Dreams", narrator: "Alex Rivers", genre: "Technology" },
  { title: "African Entrepreneurship", artistName: "Chidi Amaechi", narrator: "Chidi Amaechi", genre: "Business" },
];

const MOVIES_DATA = [
  { title: "Digital Frontier", artistName: "Nova Studios", director: "James Cameron", genre: "Sci-Fi" },
  { title: "The Last Beat", artistName: "Rhythm Films", director: "Ava DuVernay", genre: "Drama" },
  { title: "Nollywood Nights", artistName: "Lagos Pictures", director: "Kunle Afolayan", genre: "Drama" },
  { title: "Crypto Dreams", artistName: "Web3 Pictures", director: "David Fincher", genre: "Thriller" },
  { title: "The Sound of Tomorrow", artistName: "Future Films", director: "Denis Villeneuve", genre: "Sci-Fi" },
];

async function seedContent() {
  console.log("🌱 Starting content seed...");

  // Get a creator user to assign content to
  let creator = await prisma.user.findFirst({ where: { role: "creator" } });
  if (!creator) {
    creator = await prisma.user.findFirst({ where: { email: "admin@shellff.com" } });
  }
  const creatorId = creator?.id;

  // Seed Albums
  console.log("📀 Creating albums...");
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
      },
    });
    albumIds.push(album.id);

    // Add 3 tracks per album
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
  console.log(`✅ Created ${albumIds.length} albums with tracks`);

  // Seed Singles (standalone tracks need an album container)
  console.log("🎵 Creating singles...");
  const singleAlbumIds: string[] = [];
  for (let i = 0; i < SINGLES_DATA.length; i++) {
    const data = SINGLES_DATA[i];
    const existing = await prisma.album.findFirst({ where: { title: data.title, artistName: data.artistName, type: "SINGLE" } });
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
  console.log(`✅ Created ${singleAlbumIds.length} singles`);

  // Seed Audiobooks
  console.log("📚 Creating audiobooks...");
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
      },
    });
    audiobookIds.push(album.id);

    // Add chapters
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
  console.log(`✅ Created ${audiobookIds.length} audiobooks`);

  // Seed Movies/Videos
  console.log("🎬 Creating movies...");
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
      },
    });
    movieIds.push(album.id);
  }
  console.log(`✅ Created ${movieIds.length} movies`);

  // Create Segments with content
  console.log("📦 Creating segments...");

  // Delete existing segments first
  await prisma.segmentItem.deleteMany({});
  await prisma.segment.deleteMany({});

  // Trending Albums segment
  const trendingSegment = await prisma.segment.create({
    data: {
      title: "Trending Albums",
      placement: "DASHBOARD",
      type: "MUSIC",
      layout: "carousel",
      order: 0,
      isActive: true,
    },
  });
  for (let i = 0; i < albumIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: trendingSegment.id, albumId: albumIds[i], order: i },
    });
  }

  // Hot Singles segment
  const singlesSegment = await prisma.segment.create({
    data: {
      title: "Hot Singles",
      placement: "DASHBOARD",
      type: "MUSIC",
      layout: "carousel",
      order: 1,
      isActive: true,
    },
  });
  for (let i = 0; i < singleAlbumIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: singlesSegment.id, albumId: singleAlbumIds[i], order: i },
    });
  }

  // Audiobooks segment
  const audiobooksSegment = await prisma.segment.create({
    data: {
      title: "Popular Audiobooks",
      placement: "DASHBOARD",
      type: "AUDIOBOOK",
      layout: "carousel",
      order: 2,
      isActive: true,
    },
  });
  for (let i = 0; i < audiobookIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: audiobooksSegment.id, albumId: audiobookIds[i], order: i },
    });
  }

  // Movies segment
  const moviesSegment = await prisma.segment.create({
    data: {
      title: "Featured Movies",
      placement: "DASHBOARD",
      type: "MOVIE",
      layout: "carousel",
      order: 3,
      isActive: true,
    },
  });
  for (let i = 0; i < movieIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: moviesSegment.id, albumId: movieIds[i], order: i },
    });
  }

  console.log("✅ Created 4 DASHBOARD segments");

  // ===== DISCOVER SEGMENTS =====
  // New Releases segment (DISCOVER)
  const newReleasesSegment = await prisma.segment.create({
    data: {
      title: "New Releases",
      placement: "DISCOVER",
      type: "MUSIC",
      layout: "carousel",
      order: 0,
      isActive: true,
    },
  });
  // Add albums and singles in reverse order (newest first)
  const allMusicIds = [...albumIds, ...singleAlbumIds].slice(0, 6);
  for (let i = 0; i < allMusicIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: newReleasesSegment.id, albumId: allMusicIds[i], order: i },
    });
  }

  // Top Charts segment (DISCOVER)
  const topChartsSegment = await prisma.segment.create({
    data: {
      title: "Top Charts",
      placement: "DISCOVER",
      type: "MUSIC",
      layout: "carousel",
      order: 1,
      isActive: true,
    },
  });
  for (let i = 0; i < singleAlbumIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: topChartsSegment.id, albumId: singleAlbumIds[i], order: i },
    });
  }

  // Staff Picks Audiobooks segment (DISCOVER)
  const staffPicksSegment = await prisma.segment.create({
    data: {
      title: "Staff Picks - Audiobooks",
      placement: "DISCOVER",
      type: "AUDIOBOOK",
      layout: "carousel",
      order: 2,
      isActive: true,
    },
  });
  for (let i = 0; i < audiobookIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: staffPicksSegment.id, albumId: audiobookIds[i], order: i },
    });
  }

  // Cinema Corner segment (DISCOVER)
  const cinemaSegment = await prisma.segment.create({
    data: {
      title: "Cinema Corner",
      placement: "DISCOVER",
      type: "MOVIE",
      layout: "carousel",
      order: 3,
      isActive: true,
    },
  });
  for (let i = 0; i < movieIds.length; i++) {
    await prisma.segmentItem.create({
      data: { segmentId: cinemaSegment.id, albumId: movieIds[i], order: i },
    });
  }

  console.log("✅ Created 4 DISCOVER segments");
  console.log("🎉 Content seed complete!");
}

seedContent()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
