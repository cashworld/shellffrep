import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.SESSION_SECRET || "shellff-dev-secret-2024";

// Auth middleware
const authMiddleware = async (req: Request, res: Response, next: () => void) => {
  const token = req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    (req as any).user = null;
    return next();
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    (req as any).user = user;
  } catch {
    (req as any).user = null;
  }
  next();
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use(cookieParser());

  // ===== AUTH ROUTES =====
  app.post("/api/v1/auth/register", async (req, res) => {
    try {
      const { email, password, name } = req.body;
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: { email, password: hashedPassword, name },
      });
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Registration failed" });
    }
  });

  app.post("/api/v1/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Login failed" });
    }
  });

  app.post("/api/v1/auth/logout", (_req, res) => {
    res.clearCookie("token");
    res.json({ success: true });
  });

  app.get("/api/v1/auth/profile", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    res.json({ ...user, password: undefined });
  });

  app.post("/api/v1/auth/upgrade", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const sci = `SCI-${Date.now()}`;
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { 
        role: "creator",
        availableRoles: { push: "creator" },
        sci 
      }
    });
    res.json({ sci, updatedRoles: updatedUser.availableRoles });
  });

  // ===== CATALOG ROUTES =====
  app.get("/api/v1/catalog/storefront", async (req, res) => {
    const placement = (req.query.placement as string) || "DASHBOARD";
    const [heroSlides, segments] = await Promise.all([
      prisma.heroSlide.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
      prisma.segment.findMany({
        where: { placement, isActive: true },
        include: { items: { include: { track: true, album: true } } },
        orderBy: { order: "asc" }
      })
    ]);
    res.json({ hero: heroSlides, segments });
  });

  app.get("/api/v1/catalog/albums", async (_req, res) => {
    const albums = await prisma.album.findMany({
      where: { status: "APPROVED" },
      include: { tracks: true, creator: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    res.json(albums);
  });

  app.get("/api/v1/catalog/albums/:id", async (req, res) => {
    const album = await prisma.album.findUnique({
      where: { id: req.params.id },
      include: { tracks: true, creator: { select: { id: true, name: true, avatar: true } } }
    });
    if (!album) return res.status(404).json({ message: "Album not found" });
    res.json(album);
  });

  app.get("/api/v1/catalog/tracks/:id", async (req, res) => {
    const track = await prisma.track.findUnique({
      where: { id: req.params.id },
      include: { album: true }
    });
    if (!track) return res.status(404).json({ message: "Track not found" });
    res.json(track);
  });

  app.get("/api/v1/catalog/search", async (req, res) => {
    const query = (req.query.q as string) || "";
    const [tracks, albums] = await Promise.all([
      prisma.track.findMany({
        where: { OR: [{ title: { contains: query, mode: "insensitive" } }, { artistName: { contains: query, mode: "insensitive" } }] },
        take: 20
      }),
      prisma.album.findMany({
        where: { status: "APPROVED", OR: [{ title: { contains: query, mode: "insensitive" } }, { artistName: { contains: query, mode: "insensitive" } }] },
        take: 20
      })
    ]);
    res.json({ tracks, albums, artists: [] });
  });

  app.get("/api/v1/catalog/taxonomy", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.featureFlags || { genres: [], subGenres: [] });
  });

  // ===== LIBRARY ROUTES =====
  app.get("/api/v1/library/playlists", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const playlists = await prisma.playlist.findMany({
      where: { creatorId: user.id },
      include: { tracks: true }
    });
    res.json(playlists);
  });

  app.post("/api/v1/library/playlists", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { title, description } = req.body;
    const playlist = await prisma.playlist.create({
      data: { title, description, creatorId: user.id, slug: title.toLowerCase().replace(/\s+/g, "-") }
    });
    res.json(playlist);
  });

  app.get("/api/v1/library/collection", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const items = await prisma.libraryItem.findMany({
      where: { userId: user.id },
      include: { album: true, track: true }
    });
    res.json(items);
  });

  app.get("/api/v1/library/likes", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const likes = await prisma.like.findMany({ where: { userId: user.id } });
    res.json(likes.map(l => l.targetId));
  });

  // ===== WALLET ROUTES =====
  app.get("/api/v1/wallet/balance", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    let wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    if (!wallet) {
      wallet = await prisma.wallet.create({ data: { userId: user.id } });
    }
    res.json(wallet);
  });

  app.get("/api/v1/wallet/transactions", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    if (!wallet) return res.json([]);
    const transactions = await prisma.transaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { timestamp: "desc" },
      take: 50
    });
    res.json(transactions);
  });

  // ===== STREAMING ROUTES =====
  app.post("/api/v1/stream/log", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    const { trackId, eventType, duration } = req.body;
    await prisma.streamLog.create({
      data: { userId: user?.id, trackId, eventType, duration: duration || 0 }
    });
    res.json({ success: true });
  });

  // ===== ADMIN ROUTES =====
  app.get("/api/v1/admin/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config || { featureFlags: {}, s2eConfig: {} });
  });

  app.get("/api/v1/admin/patronage/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.patronConfig || {});
  });

  app.get("/api/v1/admin/promotion/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.promotionConfig || {});
  });

  app.get("/api/v1/admin/users", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const users = await prisma.user.findMany({ take: 100, select: { id: true, name: true, email: true, role: true, createdAt: true } });
    res.json(users);
  });

  // ===== FEED & SOCIAL ROUTES =====
  app.get("/api/v1/feed", async (_req, res) => {
    const posts = await prisma.post.findMany({
      where: { type: { in: ["POST", "RELEASE"] } },
      include: { user: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    res.json(posts);
  });

  app.get("/api/v1/notifications", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { timestamp: "desc" },
      take: 20
    });
    res.json(notifications);
  });

  // ===== PATRONAGE ROUTES =====
  app.get("/api/v1/patronage/listings", async (_req, res) => {
    const listings = await prisma.patronageListing.findMany({
      where: { status: "ACTIVE" },
      include: { tiers: true, creator: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(listings);
  });

  app.get("/api/v1/patronage/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.patronConfig || { enabled: true });
  });

  // ===== VENTURES ROUTES =====
  app.get("/api/v1/ventures", async (_req, res) => {
    const ventures = await prisma.venture.findMany({
      where: { status: { in: ["FUNDING", "ACTIVE"] } },
      include: { creator: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(ventures);
  });

  // ===== MARKET ROUTES =====
  app.get("/api/v1/market/items", async (_req, res) => {
    const items = await prisma.marketItem.findMany({ where: { isActive: true } });
    res.json(items);
  });

  // ===== HEALTH CHECK =====
  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  return httpServer;
}
