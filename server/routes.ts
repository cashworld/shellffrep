import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import crypto from "crypto";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.SESSION_SECRET || "shellff-dev-secret-2024";

// OTP Storage (in-memory for now, should use Redis in production)
const otpStore = new Map<string, { code: string; expires: Date; verified: boolean; purpose?: string }>();

// Email sending function (will be configured with Resend/SendGrid)
let sendEmail: ((to: string, subject: string, html: string) => Promise<boolean>) | null = null;

export function configureEmailService(emailFn: typeof sendEmail) {
  sendEmail = emailFn;
}

// Generate OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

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

// Admin middleware
// Optional auth middleware - same as authMiddleware but explicitly for routes that can work with or without auth
const optionalAuthMiddleware = async (req: Request, res: Response, next: () => void) => {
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

const adminMiddleware = async (req: Request, res: Response, next: () => void) => {
  const user = (req as any).user;
  if (!user || user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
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
      
      // Basic validation
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return res.status(400).json({ message: "Email already registered" });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: { email, password: hashedPassword, name: name || email.split('@')[0] },
      });
      const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
      res.cookie("token", token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Registration failed" });
    }
  });

  // Validate credentials without creating a session (for OTP flow step 1)
  app.post("/api/v1/auth/validate", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }
      
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Validation failed" });
    }
  });

  app.post("/api/v1/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Basic validation
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }
      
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

  // POST /auth/change-password - Change user password
  app.post("/api/v1/auth/change-password", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: "Current and new password are required" });
    if (newPassword.length < 8) return res.status(400).json({ message: "New password must be at least 8 characters" });
    if (currentPassword === newPassword) return res.status(400).json({ message: "New password must be different from current" });
    try {
      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      if (!dbUser) return res.status(404).json({ message: "User not found" });
      const validPassword = await bcrypt.compare(currentPassword, dbUser.password);
      if (!validPassword) return res.status(400).json({ message: "Current password is incorrect" });
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({ where: { id: user.id }, data: { password: hashedPassword } });
      res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  app.get("/api/v1/auth/profile", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    res.json({ ...user, password: undefined });
  });

  app.put("/api/v1/auth/profile", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { name, bio, avatar, contentPreferences, privacySettings } = req.body;
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { 
        name: name || user.name,
        bio: bio !== undefined ? bio : user.bio,
        avatar: avatar !== undefined ? avatar : user.avatar,
        contentPreferences: contentPreferences || user.contentPreferences,
        privacySettings: privacySettings || user.privacySettings
      }
    });
    res.json({ ...updated, password: undefined });
  });

  app.post("/api/v1/auth/upgrade", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { artistName, handle } = req.body;
    const sci = `SCI-${Date.now()}`;
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { 
        role: "creator",
        availableRoles: { push: "creator" },
        sci,
        name: artistName || user.name,
        handle: handle || null
      }
    });
    res.json({ sci, updatedRoles: updatedUser.availableRoles, handle: updatedUser.handle });
  });

  // ===== OTP / 2FA ROUTES =====
  app.post("/api/v1/auth/otp/request", async (req, res) => {
    try {
      const { email, purpose } = req.body;
      if (!email) return res.status(400).json({ message: "Email required" });
      
      // For signup flow, we don't require user to exist
      // For login/password reset, we verify user exists
      if (purpose !== 'signup') {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(404).json({ message: "User not found" });
      }
      
      const code = generateOtp();
      const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      
      otpStore.set(email, { code, expires, verified: false, purpose: purpose || 'login' });
      
      // Try to send email if configured
      if (sendEmail) {
        await sendEmail(email, "Your Shellff Verification Code", `
          <h2>Your verification code is: <strong>${code}</strong></h2>
          <p>This code expires in 10 minutes.</p>
          <p>If you didn't request this code, please ignore this email.</p>
        `);
        // Always include devCode for testing (TEMPORARY - remove in production)
        res.json({ success: true, message: "OTP sent to email", devCode: code });
      } else {
        // In development mode without email configured, return the code for testing
        console.log(`[OTP] Code for ${email}: ${code}`);
        res.json({ success: true, message: "OTP generated", devCode: code });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to send OTP" });
    }
  });

  app.post("/api/v1/auth/otp/verify", async (req, res) => {
    try {
      const { email, code } = req.body;
      if (!email || !code) return res.status(400).json({ message: "Email and code required" });
      
      const stored = otpStore.get(email);
      if (!stored) return res.status(400).json({ message: "No OTP requested" });
      if (new Date() > stored.expires) {
        otpStore.delete(email);
        return res.status(400).json({ message: "OTP expired" });
      }
      if (stored.code !== code) return res.status(400).json({ message: "Invalid OTP" });
      
      // Mark as verified
      stored.verified = true;
      otpStore.set(email, stored);
      
      // Only update user email verification status if user exists (not for signup flow)
      const user = await prisma.user.findUnique({ where: { email } });
      if (user) {
        await prisma.user.update({ where: { email }, data: { isEmailVerified: true } });
      }
      
      res.json({ success: true, message: "OTP verified" });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Verification failed" });
    }
  });

  app.post("/api/v1/auth/reset-password", async (req, res) => {
    try {
      const { email, newPassword } = req.body;
      
      // Validate inputs
      if (!email || !newPassword) {
        return res.status(400).json({ message: "Email and new password are required" });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      
      const stored = otpStore.get(email);
      if (!stored || !stored.verified) {
        return res.status(400).json({ message: "OTP not verified" });
      }
      
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({ where: { email }, data: { password: hashedPassword } });
      
      otpStore.delete(email);
      res.json({ success: true, message: "Password reset successfully" });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Password reset failed" });
    }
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
    const [tracks, albums, users] = await Promise.all([
      prisma.track.findMany({
        where: { OR: [{ title: { contains: query, mode: "insensitive" } }, { artistName: { contains: query, mode: "insensitive" } }] },
        take: 20
      }),
      prisma.album.findMany({
        where: { status: "APPROVED", OR: [{ title: { contains: query, mode: "insensitive" } }, { artistName: { contains: query, mode: "insensitive" } }] },
        take: 20
      }),
      prisma.user.findMany({
        where: { OR: [{ name: { contains: query, mode: "insensitive" } }, { handle: { contains: query, mode: "insensitive" } }] },
        select: { id: true, name: true, avatar: true, role: true },
        take: 10
      })
    ]);
    res.json({ tracks, albums, artists: users });
  });

  app.get("/api/v1/catalog/taxonomy", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.featureFlags || { genres: [], subGenres: [] });
  });

  app.get("/api/v1/catalog/artist/:id", async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, avatar: true, bio: true, role: true, sci: true }
    });
    if (!user) return res.status(404).json({ message: "Artist not found" });
    const albums = await prisma.album.findMany({
      where: { creatorId: req.params.id, status: "APPROVED" },
      include: { tracks: true }
    });
    res.json({ ...user, albums });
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
    const { title, description, coverArt } = req.body;
    
    // Validate title
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ message: "Title is required" });
    }
    
    const playlist = await prisma.playlist.create({
      data: { 
        title: title.trim(), 
        description: description || null, 
        creatorId: user.id, 
        slug: title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""),
        coverArt: coverArt || null
      }
    });
    res.json(playlist);
  });

  app.put("/api/v1/library/playlists/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { title, description, coverArt } = req.body;
    
    // First verify ownership
    const existing = await prisma.playlist.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.creatorId !== user.id) {
      return res.status(404).json({ message: "Playlist not found" });
    }
    
    const playlist = await prisma.playlist.update({
      where: { id: req.params.id },
      data: { title, description, coverArt }
    });
    res.json(playlist);
  });

  app.delete("/api/v1/library/playlists/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    // First verify ownership
    const existing = await prisma.playlist.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.creatorId !== user.id) {
      return res.status(404).json({ message: "Playlist not found" });
    }
    
    await prisma.playlist.delete({ where: { id: req.params.id } });
    res.json({ success: true });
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

  app.post("/api/v1/library/collection", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { albumId, trackId, type } = req.body;
    const item = await prisma.libraryItem.create({
      data: { userId: user.id, albumId, trackId, type: type || "OWNED" }
    });
    res.json(item);
  });

  app.get("/api/v1/library/likes", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const likes = await prisma.like.findMany({ where: { userId: user.id } });
    res.json(likes.map(l => l.targetId));
  });

  app.post("/api/v1/library/likes/:targetId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { targetType } = req.body;
    try {
      await prisma.like.create({
        data: { userId: user.id, targetId: req.params.targetId, targetType: targetType || "track" }
      });
      res.json({ success: true });
    } catch {
      res.json({ success: true }); // Already liked
    }
  });

  app.delete("/api/v1/library/likes/:targetId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    await prisma.like.deleteMany({ where: { userId: user.id, targetId: req.params.targetId } });
    res.json({ success: true });
  });

  app.get("/api/v1/library/history", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const history = await prisma.listeningHistory.findMany({
      where: { userId: user.id },
      include: { track: true },
      orderBy: { playedAt: "desc" },
      take: 50
    });
    res.json(history);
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

  app.get("/api/v1/wallet/payout-methods", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const methods = await prisma.payoutMethod.findMany({ where: { userId: user.id } });
    res.json(methods);
  });

  app.post("/api/v1/wallet/payout-methods", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { type, details, currency } = req.body;
    const method = await prisma.payoutMethod.create({
      data: { userId: user.id, type, details, currency, isVerified: false }
    });
    res.json(method);
  });

  // PUT /wallet/payout-methods/:id - Update payout method
  app.put("/api/v1/wallet/payout-methods/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { id } = req.params;
    const { type, details, currency } = req.body;
    try {
      const method = await prisma.payoutMethod.findFirst({ where: { id, userId: user.id } });
      if (!method) return res.status(404).json({ message: "Payout method not found" });
      const updated = await prisma.payoutMethod.update({
        where: { id },
        data: { type, details, currency }
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update payout method" });
    }
  });

  // DELETE /wallet/payout-methods/:id - Delete payout method
  app.delete("/api/v1/wallet/payout-methods/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { id } = req.params;
    try {
      const method = await prisma.payoutMethod.findFirst({ where: { id, userId: user.id } });
      if (!method) return res.status(404).json({ message: "Payout method not found" });
      await prisma.payoutMethod.delete({ where: { id } });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete payout method" });
    }
  });

  // POST /wallet/deposit-address - Generate deposit address
  app.post("/api/v1/wallet/deposit-address", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    try {
      let wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) {
        wallet = await prisma.wallet.create({ data: { userId: user.id } });
      }
      const address = `shellff_${user.id.substring(0, 8)}_${Date.now().toString(36)}`;
      res.json({ address, network: "SOLANA", expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate deposit address" });
    }
  });

  // POST /wallet/deposit - Record a deposit
  app.post("/api/v1/wallet/deposit", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { amount, currency, paymentProvider, network } = req.body;
    try {
      let wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) {
        wallet = await prisma.wallet.create({ data: { userId: user.id } });
      }
      const updateData: any = {};
      if (currency === 'USD') {
        updateData.purchasesBalance = { increment: parseFloat(amount) };
      } else if (currency === 'SHC') {
        updateData.shc = { increment: parseFloat(amount) };
      } else if (currency === 'SOL') {
        updateData.sol = { increment: parseFloat(amount) };
      } else {
        const localBalances = (wallet.localBalances as any) || {};
        if (!localBalances[currency]) localBalances[currency] = { available: 0, locked: 0, purchases: 0 };
        localBalances[currency].purchases += parseFloat(amount);
        updateData.localBalances = localBalances;
      }
      const updatedWallet = await prisma.wallet.update({ where: { id: wallet.id }, data: updateData });
      await prisma.transaction.create({
        data: {
          walletId: wallet.id,
          type: 'DEPOSIT',
          amount: parseFloat(amount),
          currency,
          status: 'COMPLETED',
          description: `Deposit via ${paymentProvider || 'direct'}${network ? ` on ${network}` : ''}`
        }
      });
      res.json({ success: true, wallet: updatedWallet });
    } catch (error) {
      res.status(500).json({ message: "Failed to process deposit" });
    }
  });

  // POST /wallet/withdraw - Process withdrawal
  app.post("/api/v1/wallet/withdraw", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { amount, currency, payoutMethodId } = req.body;
    try {
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const payoutMethod = await prisma.payoutMethod.findFirst({ where: { id: payoutMethodId, userId: user.id } });
      if (!payoutMethod) return res.status(400).json({ message: "Payout method not found" });
      let balance = 0;
      if (currency === 'USD') balance = Number(wallet.fiat || 0);
      else if (currency === 'SHC') balance = Number(wallet.shc || 0);
      else if (currency === 'SOL') balance = Number(wallet.sol || 0);
      if (balance < parseFloat(amount)) return res.status(400).json({ message: "Insufficient balance" });
      const updateData: any = {};
      if (currency === 'USD') updateData.fiat = { decrement: parseFloat(amount) };
      else if (currency === 'SHC') updateData.shc = { decrement: parseFloat(amount) };
      else if (currency === 'SOL') updateData.sol = { decrement: parseFloat(amount) };
      await prisma.wallet.update({ where: { id: wallet.id }, data: updateData });
      await prisma.transaction.create({
        data: {
          walletId: wallet.id,
          type: 'WITHDRAWAL',
          amount: parseFloat(amount),
          currency,
          status: 'PENDING',
          description: `Withdrawal to ${payoutMethod.type}`
        }
      });
      res.json({ success: true, message: "Withdrawal request submitted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to process withdrawal" });
    }
  });

  // POST /wallet/tip - Send a tip to another user
  app.post("/api/v1/wallet/tip", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { targetUserId, amount, currency, postId } = req.body;
    try {
      if (targetUserId === user.id) return res.status(400).json({ message: "Cannot tip yourself" });
      const senderWallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!senderWallet) return res.status(400).json({ message: "No wallet found" });
      let balance = currency === 'SHC' ? Number(senderWallet.shc || 0) : Number(senderWallet.purchasesBalance || 0);
      if (balance < parseFloat(amount)) return res.status(400).json({ message: "Insufficient balance" });
      let recipientWallet = await prisma.wallet.findUnique({ where: { userId: targetUserId } });
      if (!recipientWallet) {
        recipientWallet = await prisma.wallet.create({ data: { userId: targetUserId } });
      }
      const deductField = currency === 'SHC' ? 'shc' : 'purchasesBalance';
      const addField = currency === 'SHC' ? 'shc' : 'fiat';
      await prisma.wallet.update({ where: { id: senderWallet.id }, data: { [deductField]: { decrement: parseFloat(amount) } } });
      await prisma.wallet.update({ where: { id: recipientWallet.id }, data: { [addField]: { increment: parseFloat(amount) } } });
      await prisma.transaction.create({
        data: { walletId: senderWallet.id, type: 'TIP_OUT', amount: parseFloat(amount), currency, status: 'COMPLETED', description: `Tip to user${postId ? ` on post ${postId}` : ''}` }
      });
      await prisma.transaction.create({
        data: { walletId: recipientWallet.id, type: 'TIP_IN', amount: parseFloat(amount), currency, status: 'COMPLETED', description: `Tip received` }
      });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to send tip" });
    }
  });

  // POST /wallet/claim-shc - Claim mined SHC
  app.post("/api/v1/wallet/claim-shc", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { amount } = req.body;
    try {
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const vBalance = Number(wallet.softLocked || 0);
      if (vBalance < parseFloat(amount)) return res.status(400).json({ message: "Insufficient vSHC balance" });
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { softLocked: { decrement: parseFloat(amount) }, shc: { increment: parseFloat(amount) } }
      });
      await prisma.transaction.create({
        data: { walletId: wallet.id, type: 'SHC_CLAIM', amount: parseFloat(amount), currency: 'SHC', status: 'COMPLETED', description: 'Claimed mined SHC' }
      });
      res.json({ success: true, claimed: amount });
    } catch (error) {
      res.status(500).json({ message: "Failed to claim SHC" });
    }
  });

  // POST /wallet/redeem - Redeem a voucher code
  app.post("/api/v1/wallet/redeem", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { code } = req.body;
    try {
      const voucher = await prisma.redemptionCode.findFirst({ where: { code, status: 'ACTIVE' } });
      if (!voucher) return res.status(400).json({ message: "Invalid or expired voucher code" });
      let wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) {
        wallet = await prisma.wallet.create({ data: { userId: user.id } });
      }
      const amount = Number(voucher.value || 0);
      const currency = voucher.currency || 'USD';
      const updateData: any = {};
      if (currency === 'USD') updateData.purchasesBalance = { increment: amount };
      else if (currency === 'SHC') updateData.shc = { increment: amount };
      await prisma.wallet.update({ where: { id: wallet.id }, data: updateData });
      await prisma.redemptionCode.update({ where: { id: voucher.id }, data: { status: 'REDEEMED', redeemedBy: user.id, redeemedAt: new Date() } });
      await prisma.transaction.create({
        data: { walletId: wallet.id, type: 'VOUCHER_REDEEM', amount, currency, status: 'COMPLETED', description: `Redeemed voucher ${code}` }
      });
      res.json({ success: true, amount, currency });
    } catch (error) {
      res.status(500).json({ message: "Failed to redeem voucher" });
    }
  });

  // POST /wallet/ticket/transfer - Transfer to tickets wallet
  app.post("/api/v1/wallet/ticket/transfer", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { amount, currency } = req.body;
    try {
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      let sourceBalance = currency === 'SHC' ? Number(wallet.shc || 0) : Number(wallet.purchasesBalance || 0);
      if (sourceBalance < parseFloat(amount)) return res.status(400).json({ message: "Insufficient balance" });
      const deductField = currency === 'SHC' ? 'shc' : 'purchasesBalance';
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { [deductField]: { decrement: parseFloat(amount) }, purchasesBalance: { increment: parseFloat(amount) } }
      });
      res.json({ success: true, transferred: amount });
    } catch (error) {
      res.status(500).json({ message: "Failed to transfer to tickets" });
    }
  });

  // POST /wallet/spend-virtual - Spend virtual SHC on perks
  app.post("/api/v1/wallet/spend-virtual", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { actionId } = req.body;
    try {
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const cost = 10;
      if (Number(wallet.softLocked || 0) < cost) return res.status(400).json({ message: "Insufficient vSHC" });
      await prisma.wallet.update({ where: { id: wallet.id }, data: { softLocked: { decrement: cost } } });
      res.json({ success: true, spent: cost, action: actionId });
    } catch (error) {
      res.status(500).json({ message: "Failed to spend virtual SHC" });
    }
  });

  // POST /wallet/link - Link external wallet
  app.post("/api/v1/wallet/link", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { publicKey, signature, message } = req.body;
    try {
      let wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) {
        wallet = await prisma.wallet.create({ data: { userId: user.id } });
      }
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { externalWalletAddress: publicKey }
      });
      res.json({ success: true, linkedAddress: publicKey });
    } catch (error) {
      res.status(500).json({ message: "Failed to link wallet" });
    }
  });

  // POST /wallet/sweep-to-global - Sweep local balance to global
  app.post("/api/v1/wallet/sweep-to-global", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { currency, amount } = req.body;
    try {
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const localBalances = (wallet.localBalances as any) || {};
      if (!localBalances[currency] || localBalances[currency].available < parseFloat(amount)) {
        return res.status(400).json({ message: "Insufficient local balance" });
      }
      localBalances[currency].available -= parseFloat(amount);
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { localBalances, fiat: { increment: parseFloat(amount) } }
      });
      res.json({ success: true, swept: amount, fromCurrency: currency });
    } catch (error) {
      res.status(500).json({ message: "Failed to sweep to global" });
    }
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

  // ===== SOCIAL / FEED ROUTES =====
  app.get("/api/v1/feed", async (_req, res) => {
    const posts = await prisma.post.findMany({
      where: { type: { in: ["POST", "RELEASE", "QUOTE"] } },
      include: { 
        user: { select: { id: true, name: true, avatar: true, handle: true } },
        reference: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    res.json(posts);
  });

  app.get("/api/v1/social/feed", async (req, res) => {
    const type = req.query.type as string || "foryou";
    const posts = await prisma.post.findMany({
      where: { type: { in: ["POST", "RELEASE", "QUOTE", "REPOST"] } },
      include: { 
        user: { select: { id: true, name: true, avatar: true, handle: true } },
        reference: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      },
      orderBy: { createdAt: "desc" },
      take: 50
    });
    res.json(posts);
  });

  app.get("/api/v1/social/post/:id", async (req, res) => {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: { 
        user: { select: { id: true, name: true, avatar: true, handle: true } },
        reference: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      }
    });
    if (!post) return res.status(404).json({ message: "Post not found" });
    
    // Get replies
    const replies = await prisma.post.findMany({
      where: { referenceId: req.params.id, type: "REPLY" },
      include: { user: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "asc" }
    });
    
    res.json({ main: post, replies, parent: post.reference });
  });

  app.post("/api/v1/social/post", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    const { content, mediaId, mediaType, replyToId } = req.body;
    
    const post = await prisma.post.create({
      data: {
        userId: user.id,
        type: replyToId ? "REPLY" : "POST",
        content,
        mediaId: mediaId || null,
        mediaType: mediaType || null,
        referenceId: replyToId || null
      },
      include: { user: { select: { id: true, name: true, avatar: true } } }
    });
    
    // Update reply count on parent if this is a reply
    if (replyToId) {
      await prisma.post.update({
        where: { id: replyToId },
        data: { comments: { increment: 1 } }
      });
    }
    
    res.json(post);
  });

  app.post("/api/v1/social/repost", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    const { referenceId, content } = req.body;
    
    const post = await prisma.post.create({
      data: {
        userId: user.id,
        type: content ? "QUOTE" : "REPOST",
        content: content || null,
        referenceId
      },
      include: { user: { select: { id: true, name: true, avatar: true } } }
    });
    
    // Update repost count on original
    await prisma.post.update({
      where: { id: referenceId },
      data: { reposts: { increment: 1 } }
    });
    
    res.json(post);
  });

  app.post("/api/v1/social/view/:postId", async (req, res) => {
    await prisma.post.update({
      where: { id: req.params.postId },
      data: { views: { increment: 1 } }
    });
    res.json({ success: true });
  });

  // POST /social/like/:postId - Toggle like on a post
  app.post("/api/v1/social/like/:postId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { postId } = req.params;
    try {
      const post = await prisma.post.findUnique({ where: { id: postId } });
      if (!post) return res.status(404).json({ message: "Post not found" });
      const existing = await prisma.like.findFirst({ where: { userId: user.id, targetId: postId, type: 'POST' } });
      if (existing) {
        await prisma.like.delete({ where: { id: existing.id } });
        await prisma.post.update({ where: { id: postId }, data: { likes: { decrement: 1 } } });
        res.json({ liked: false });
      } else {
        await prisma.like.create({ data: { userId: user.id, targetId: postId, type: 'POST' } });
        await prisma.post.update({ where: { id: postId }, data: { likes: { increment: 1 } } });
        res.json({ liked: true });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle like" });
    }
  });

  // POST /social/reply - Reply to a post
  app.post("/api/v1/social/reply", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { postId, content } = req.body;
    try {
      const reply = await prisma.post.create({
        data: { userId: user.id, content, type: 'REPLY', referenceId: postId },
        include: { user: { select: { id: true, name: true, avatar: true } } }
      });
      await prisma.post.update({ where: { id: postId }, data: { replies: { increment: 1 } } });
      res.json(reply);
    } catch (error) {
      res.status(500).json({ message: "Failed to post reply" });
    }
  });

  app.get("/api/v1/social/search", async (req, res) => {
    const query = (req.query.q as string) || "";
    const posts = await prisma.post.findMany({
      where: { content: { contains: query, mode: "insensitive" } },
      include: { user: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" },
      take: 20
    });
    const users = await prisma.user.findMany({
      where: { OR: [{ name: { contains: query, mode: "insensitive" } }, { handle: { contains: query, mode: "insensitive" } }] },
      select: { id: true, name: true, avatar: true, handle: true, bio: true },
      take: 10
    });
    res.json({ top: posts, latest: posts, people: users });
  });

  app.get("/api/v1/social/sidebar/who-to-follow", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    const users = await prisma.user.findMany({
      where: { id: { not: user?.id }, role: { in: ["creator", "admin"] } },
      select: { id: true, name: true, avatar: true, handle: true, bio: true },
      take: 5
    });
    res.json(users);
  });

  app.post("/api/v1/social/follow/:targetId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    try {
      await prisma.follow.create({
        data: { followerId: user.id, followingId: req.params.targetId }
      });
      res.json({ success: true });
    } catch {
      res.json({ success: true }); // Already following
    }
  });

  app.delete("/api/v1/social/follow/:targetId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    await prisma.follow.deleteMany({
      where: { followerId: user.id, followingId: req.params.targetId }
    });
    res.json({ success: true });
  });

  // ===== NOTIFICATIONS =====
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

  app.put("/api/v1/notifications/:id/read", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    await prisma.notification.update({
      where: { id: req.params.id, userId: user.id },
      data: { isRead: true }
    });
    res.json({ success: true });
  });

  app.put("/api/v1/notifications/read-all", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true }
    });
    res.json({ success: true });
  });

  // ===== ADMIN ROUTES =====
  app.get("/api/v1/admin/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config || { featureFlags: {}, s2eConfig: {} });
  });

  app.put("/api/v1/admin/config", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    
    try {
      const { featureFlags, s2eConfig, patronConfig, promotionConfig, socialConfig, antiFraudConfig, tippingConfig } = req.body;
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { 
          ...(featureFlags && { featureFlags }),
          ...(s2eConfig && { s2eConfig }),
          ...(patronConfig && { patronConfig }),
          ...(promotionConfig && { promotionConfig }),
          ...(socialConfig && { socialConfig }),
          ...(antiFraudConfig && { antiFraudConfig }),
          ...(tippingConfig && { tippingConfig })
        },
        create: { 
          key: 'GLOBAL',
          featureFlags: featureFlags || {},
          s2eConfig: s2eConfig || {},
          patronConfig: patronConfig || {},
          promotionConfig: promotionConfig || {},
          socialConfig: socialConfig || {}
        }
      });
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to update config" });
    }
  });

  // Bootstrap endpoint - seeds initial users when database is empty (no auth required)
  // This allows first-time setup on production
  app.post("/api/v1/bootstrap", async (_req, res) => {
    try {
      // Check if any users exist - only allow bootstrap if database is empty
      const userCount = await prisma.user.count();
      if (userCount > 0) {
        return res.status(403).json({ 
          success: false, 
          message: 'Bootstrap not available - users already exist. Use admin seed endpoint instead.' 
        });
      }
      
      const results: string[] = [];
      const passwordHash = await bcrypt.hash('shellff123', 10);
      
      // Seed all demo users
      const usersData = [
        { id: 'u-l1', email: 'alice@shellff.com', name: 'Alice', role: 'listener', availableRoles: ['listener'], homeCountry: 'US' },
        { id: 'u-admin', email: 'admin@shellff.com', name: 'Admin', role: 'admin', availableRoles: ['listener', 'creator', 'admin'] },
        { id: 'creator-001', email: 'creator@shellff.com', name: 'Demo Creator', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100001' },
        { id: 'u-c1', email: 'artist1@shellff.com', name: 'Cyberwave', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100002' },
        { id: 'u-adebayo', email: 'adebayo@shellff.com', name: 'Adebayo', role: 'listener', availableRoles: ['listener'], homeCountry: 'NG', preferredEconomy: 'NGN' },
        { id: 'u-manager', email: 'manager@shellff.com', name: 'Senior Manager', role: 'manager', availableRoles: ['manager', 'listener'] },
        { id: 'u-shop1', email: 'shop1@shellff.com', name: 'Vinyl Haven', role: 'shop', availableRoles: ['shop', 'listener'] },
      ];
      
      for (const u of usersData) {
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
            homeCountry: (u as any).homeCountry || null,
            preferredEconomy: (u as any).preferredEconomy || null,
            virtualShc: '500',
            shcStatus: 'VIRTUAL',
            trustScore: 50,
          },
        });
        await prisma.wallet.create({
          data: {
            userId: u.id,
            fiat: u.role === 'admin' ? 1000 : 10,
            shc: u.role === 'admin' ? 50000 : 100,
            purchasesBalance: 25,
            sol: 0,
            depositAddress: `MOCK-${u.id}-SOL`,
            encryptedPrivKey: 'mock-key',
          },
        });
        results.push(`Created user: ${u.email}`);
      }
      
      // Seed system config
      await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: {},
        create: {
          key: 'GLOBAL',
          s2eConfig: { enabled: true, ratePerStream: 0.5, dailyCap: 50, minDuration: 30 },
          featureFlags: { s2e: true, registration: true, album_uploads: true, market: true, feed: true, patronage: true },
          revenueConfig: { publishing: 0, barcode: 0 },
        },
      });
      results.push('System config ready');
      
      res.json({ 
        success: true, 
        results, 
        message: `Bootstrap complete! Created ${usersData.length} demo users. You can now login with admin@shellff.com / shellff123` 
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Check if bootstrap is needed (no users in database)
  app.get("/api/v1/bootstrap/status", async (_req, res) => {
    try {
      const userCount = await prisma.user.count();
      res.json({ needsBootstrap: userCount === 0 });
    } catch (error: any) {
      res.json({ needsBootstrap: true }); // If error, likely needs bootstrap
    }
  });

  // Admin seed endpoint - seeds demo users and content to any environment
  app.post("/api/v1/admin/seed", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const results: string[] = [];
      const passwordHash = await bcrypt.hash('shellff123', 10);
      
      // Seed users
      const usersData = [
        { id: 'u-l1', email: 'alice@shellff.com', name: 'Alice', role: 'listener', availableRoles: ['listener'], homeCountry: 'US' },
        { id: 'u-admin', email: 'admin@shellff.com', name: 'Admin', role: 'admin', availableRoles: ['listener', 'creator', 'admin'] },
        { id: 'creator-001', email: 'creator@shellff.com', name: 'Demo Creator', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100001' },
        { id: 'u-c1', email: 'artist1@shellff.com', name: 'Cyberwave', role: 'creator', availableRoles: ['creator', 'listener'], sci: 'SCI100002' },
        { id: 'u-adebayo', email: 'adebayo@shellff.com', name: 'Adebayo', role: 'listener', availableRoles: ['listener'], homeCountry: 'NG', preferredEconomy: 'NGN' },
        { id: 'u-manager', email: 'manager@shellff.com', name: 'Senior Manager', role: 'manager', availableRoles: ['manager', 'listener'] },
        { id: 'u-shop1', email: 'shop1@shellff.com', name: 'Vinyl Haven', role: 'shop', availableRoles: ['shop', 'listener'] },
      ];
      
      for (const u of usersData) {
        const existing = await prisma.user.findUnique({ where: { email: u.email } });
        if (!existing) {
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
              homeCountry: (u as any).homeCountry || null,
              preferredEconomy: (u as any).preferredEconomy || null,
              virtualShc: '500',
              shcStatus: 'VIRTUAL',
              trustScore: 50,
            },
          });
          await prisma.wallet.create({
            data: {
              userId: u.id,
              fiat: u.role === 'admin' ? 1000 : 10,
              shc: u.role === 'admin' ? 50000 : 100,
              purchasesBalance: 25,
              sol: 0,
              depositAddress: `MOCK-${u.id}-SOL`,
              encryptedPrivKey: 'mock-key',
            },
          });
          results.push(`Created user: ${u.email}`);
        }
      }
      
      // Seed system config
      await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: {},
        create: {
          key: 'GLOBAL',
          s2eConfig: { enabled: true, ratePerStream: 0.5, dailyCap: 50, minDuration: 30 },
          featureFlags: { s2e: true, registration: true, album_uploads: true, market: true, feed: true, patronage: true },
          revenueConfig: { publishing: 0, barcode: 0 },
        },
      });
      results.push('System config ready');
      
      res.json({ success: true, results, message: `Seed complete. ${results.length} operations performed.` });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get("/api/v1/admin/patronage/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.patronConfig || {});
  });

  // Admin: Get all patronage listings for management
  app.get("/api/v1/admin/patronage/listings", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const listings = await prisma.patronageListing.findMany({
        include: { tiers: true, creator: { select: { id: true, name: true, avatar: true } } },
        orderBy: { createdAt: "desc" }
      });
      res.json(listings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch patronage listings" });
    }
  });

  // Admin: Toggle featured status for a patronage listing
  app.patch("/api/v1/admin/patronage/:id/feature", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const { featuredOnDiscover, featuredOrder } = req.body;
      
      const updated = await prisma.patronageListing.update({
        where: { id },
        data: { 
          featuredOnDiscover: featuredOnDiscover ?? undefined,
          featuredOrder: featuredOrder ?? undefined
        },
        include: { tiers: true }
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update listing feature status" });
    }
  });

  app.get("/api/v1/admin/promotion/config", async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.promotionConfig || {});
  });

  // PUT /admin/promotion/config - Update promotion config
  app.put("/api/v1/admin/promotion/config", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { promotionConfig: req.body },
        create: { key: 'GLOBAL', promotionConfig: req.body }
      });
      res.json(config.promotionConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to update promotion config" });
    }
  });

  // PUT /admin/patronage/config - Update patronage config
  app.put("/api/v1/admin/patronage/config", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { patronConfig: req.body },
        create: { key: 'GLOBAL', patronConfig: req.body }
      });
      res.json(config.patronConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to update patronage config" });
    }
  });

  // PUT /admin/payments/providers - Update payment providers
  app.put("/api/v1/admin/payments/providers", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { providers } = req.body;
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { paymentProviders: providers },
        create: { key: 'GLOBAL', paymentProviders: providers }
      });
      res.json(config.paymentProviders);
    } catch (error) {
      res.status(500).json({ message: "Failed to update payment providers" });
    }
  });

  // PUT /admin/codes/config - Update barcode config
  app.put("/api/v1/admin/codes/config", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { tiers } = req.body;
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { barcodeTiers: tiers },
        create: { key: 'GLOBAL', barcodeTiers: tiers }
      });
      res.json(config.barcodeTiers);
    } catch (error) {
      res.status(500).json({ message: "Failed to update barcode config" });
    }
  });

  // POST /admin/users/create-manager - Create manager user
  app.post("/api/v1/admin/users/create-manager", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { email, name, password } = req.body;
      const hashedPassword = await bcrypt.hash(password || 'manager123', 10);
      const manager = await prisma.user.create({
        data: {
          email,
          name,
          password: hashedPassword,
          role: 'manager',
          availableRoles: ['manager', 'listener'],
          isEmailVerified: true
        }
      });
      res.json({ ...manager, password: undefined });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to create manager" });
    }
  });

  // POST /admin/users/:id/reset-password - Reset user password
  app.post("/api/v1/admin/users/:id/reset-password", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { newPassword } = req.body;
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: req.params.id },
        data: { password: hashedPassword }
      });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // POST /admin/users/seize-assets - Seize user assets
  app.post("/api/v1/admin/users/seize-assets", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { userId, reason } = req.body;
      const wallet = await prisma.wallet.findUnique({ where: { userId } });
      if (wallet) {
        await prisma.wallet.update({
          where: { userId },
          data: { shc: 0, fiat: 0, purchasesBalance: 0 }
        });
        await prisma.user.update({
          where: { id: userId },
          data: { isBanned: true, banReason: `Assets seized: ${reason}` }
        });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to seize assets" });
    }
  });

  // GET /admin/security/flagged - Get flagged sessions
  app.get("/api/v1/admin/security/flagged", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const flaggedUsers = await prisma.user.findMany({
        where: { OR: [{ isBanned: true }, { trustScore: { lt: 30 } }] },
        take: 50,
        select: { id: true, name: true, email: true, trustScore: true, isBanned: true, banReason: true }
      });
      res.json(flaggedUsers);
    } catch (error) {
      res.json([]);
    }
  });

  // POST /admin/revenue/fund - Fund a territory pool
  app.post("/api/v1/admin/revenue/fund", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { amount, countryCode } = req.body;
      const pool = await prisma.territoryPool.update({
        where: { code: countryCode },
        data: { balance: { increment: amount } }
      });
      res.json(pool);
    } catch (error) {
      res.status(500).json({ message: "Failed to fund pool" });
    }
  });

  // PUT /admin/revenue/pools/:code - Update pool config
  app.put("/api/v1/admin/revenue/pools/:code", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const pool = await prisma.territoryPool.update({
        where: { code: req.params.code },
        data: req.body
      });
      res.json(pool);
    } catch (error) {
      res.status(500).json({ message: "Failed to update pool" });
    }
  });

  // POST /admin/market/revenue/adjust - Adjust market revenue
  app.post("/api/v1/admin/market/revenue/adjust", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { type, amount, action } = req.body;
      // Log the adjustment (in production this would update actual revenue records)
      res.json({ success: true, type, amount, action });
    } catch (error) {
      res.status(500).json({ message: "Failed to adjust revenue" });
    }
  });

  // POST /admin/finance/wallet/adjust - Adjust user wallet
  app.post("/api/v1/admin/finance/wallet/adjust", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { userId, type, amount, reason } = req.body;
      const update = type === 'credit' 
        ? { shc: { increment: amount } }
        : { shc: { decrement: amount } };
      const wallet = await prisma.wallet.update({
        where: { userId },
        data: update
      });
      res.json({ success: true, wallet, reason });
    } catch (error) {
      res.status(500).json({ message: "Failed to adjust wallet" });
    }
  });

  // POST /admin/finance/sweep - Sweep hot wallet
  app.post("/api/v1/admin/finance/sweep", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { amount, destination } = req.body;
      // In production, this would trigger actual blockchain sweep
      res.json({ success: true, amount, destination, txId: `sweep-${Date.now()}` });
    } catch (error) {
      res.status(500).json({ message: "Failed to sweep wallet" });
    }
  });

  // POST /admin/finance/voucher - Create voucher
  app.post("/api/v1/admin/finance/voucher", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { amount, currency } = req.body;
      const code = `V-${Date.now().toString(36).toUpperCase()}`;
      res.json({ success: true, code, amount, currency });
    } catch (error) {
      res.status(500).json({ message: "Failed to create voucher" });
    }
  });

  // POST /admin/finance/adjust - Adjust platform revenue
  app.post("/api/v1/admin/finance/adjust", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { stream, amount, type } = req.body;
      res.json({ success: true, stream, amount, type });
    } catch (error) {
      res.status(500).json({ message: "Failed to adjust revenue" });
    }
  });

  // POST /admin/content/takedown - Takedown content
  app.post("/api/v1/admin/content/takedown", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { targetId, reason } = req.body;
      // Try album first, then track
      let result = await prisma.album.updateMany({ 
        where: { id: targetId }, 
        data: { status: 'removed' } 
      });
      if (result.count === 0) {
        result = await prisma.track.updateMany({ 
          where: { id: targetId }, 
          data: { isExplicit: true } // Mark as explicit/hidden
        });
      }
      res.json({ success: true, reason });
    } catch (error) {
      res.status(500).json({ message: "Failed to takedown content" });
    }
  });

  // GET /admin/content/search - Search content
  app.get("/api/v1/admin/content/search", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const q = (req.query.q as string) || '';
      const albums = await prisma.album.findMany({
        where: { title: { contains: q, mode: 'insensitive' } },
        take: 20,
        include: { artist: { select: { name: true } } }
      });
      res.json(albums);
    } catch (error) {
      res.json([]);
    }
  });

  // POST /admin/ads/review - Review ad campaign
  app.post("/api/v1/admin/ads/review", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { campaignId, status } = req.body;
      const campaign = await prisma.adCampaign.update({
        where: { id: campaignId },
        data: { status }
      });
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ message: "Failed to review ad" });
    }
  });

  // POST /admin/codes/invalidate-range - Invalidate PCID range
  app.post("/api/v1/admin/codes/invalidate-range", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { start, end } = req.body;
      res.json({ success: true, invalidated: `${start} to ${end}` });
    } catch (error) {
      res.status(500).json({ message: "Failed to invalidate range" });
    }
  });

  // GET /admin/social/parties - Get active listening parties
  app.get("/api/v1/admin/social/parties", authMiddleware, adminMiddleware, async (_req, res) => {
    res.json([]); // Placeholder - listening parties feature
  });

  // POST /admin/social/parties/:id/terminate - Terminate party
  app.post("/api/v1/admin/social/parties/:id/terminate", authMiddleware, adminMiddleware, async (req, res) => {
    res.json({ success: true, id: req.params.id });
  });

  // GET /admin/social/reports - Get reported comments
  app.get("/api/v1/admin/social/reports", authMiddleware, adminMiddleware, async (_req, res) => {
    res.json([]); // Placeholder - reports feature
  });

  // POST /admin/social/reports/:id/resolve - Resolve report
  app.post("/api/v1/admin/social/reports/:id/resolve", authMiddleware, adminMiddleware, async (req, res) => {
    res.json({ success: true, id: req.params.id, action: req.body.action });
  });

  // GET /admin/social/trends - Get social trends
  app.get("/api/v1/admin/social/trends", authMiddleware, adminMiddleware, async (_req, res) => {
    res.json({ topHashtags: [], topPosts: [], activeUsers: 0 });
  });

  // POST /admin/security/clusters/mass-freeze - Mass freeze fraud cluster
  app.post("/api/v1/admin/security/clusters/mass-freeze", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { anchor, reason } = req.body;
      // In production, this would freeze all related accounts
      res.json({ success: true, anchor, reason, frozenCount: 0 });
    } catch (error) {
      res.status(500).json({ message: "Failed to mass freeze" });
    }
  });

  // POST /notifications/broadcast - Send broadcast notification
  app.post("/api/v1/notifications/broadcast", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { title, message, type } = req.body;
      // In production, this would create notifications for all users
      res.json({ success: true, title, message, type });
    } catch (error) {
      res.status(500).json({ message: "Failed to send broadcast" });
    }
  });

  // GET /admin/patronage/boosts - Get SHC boosts
  app.get("/api/v1/admin/patronage/boosts", authMiddleware, adminMiddleware, async (_req, res) => {
    res.json([]); // Placeholder - boosts feature
  });

  // POST /admin/patronage/boosts - Add SHC boost
  app.post("/api/v1/admin/patronage/boosts", authMiddleware, adminMiddleware, async (req, res) => {
    const { targetId, multiplier, expiresAt } = req.body;
    res.json({ id: `boost-${Date.now()}`, targetId, multiplier, expiresAt });
  });

  // DELETE /admin/patronage/boosts/:id - Remove SHC boost
  app.delete("/api/v1/admin/patronage/boosts/:id", authMiddleware, adminMiddleware, async (req, res) => {
    res.json({ success: true, id: req.params.id });
  });

  // PUT /admin/ai/config - Update AI config
  app.put("/api/v1/admin/ai/config", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { aiConfig: req.body },
        create: { key: 'GLOBAL', aiConfig: req.body }
      });
      res.json(config.aiConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to update AI config" });
    }
  });

  // GET /mining/config - Get mining config
  app.get("/api/v1/mining/config", authMiddleware, async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.s2eConfig || { enabled: true, ratePerStream: 0.5 });
  });

  // GET /mining/stats - Mining statistics
  app.get("/api/v1/mining/stats", authMiddleware, async (_req, res) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      // Attempt to get streaming stats from wallets
      const wallets = await prisma.wallet.findMany({
        select: { softLocked: true }
      });
      const totalMined = wallets.reduce((sum, w) => sum + Number(w.softLocked || 0), 0);
      const activeMiners = wallets.filter(w => Number(w.softLocked || 0) > 0).length;
      res.json({
        totalMinedToday: Math.min(totalMined * 0.1, 500), // Estimated daily fraction
        activeMiners
      });
    } catch {
      res.json({ totalMinedToday: 0, activeMiners: 0 });
    }
  });

  // PUT /mining/config - Update mining config
  app.put("/api/v1/mining/config", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { s2eConfig: req.body },
        create: { key: 'GLOBAL', s2eConfig: req.body }
      });
      res.json(config.s2eConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to update mining config" });
    }
  });

  app.get("/api/v1/admin/users", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const users = await prisma.user.findMany({ 
      take: 100, 
      select: { id: true, name: true, email: true, role: true, createdAt: true, isBanned: true, isActive: true } 
    });
    res.json(users);
  });

  app.get("/api/v1/admin/users/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const targetUser = await prisma.user.findUnique({ 
      where: { id: req.params.id },
      select: { id: true, name: true, email: true, role: true, availableRoles: true, createdAt: true, isBanned: true, banReason: true, trustScore: true }
    });
    res.json(targetUser);
  });

  app.put("/api/v1/admin/users/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { role, isBanned, banReason, trustScore } = req.body;
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role, isBanned, banReason, trustScore }
    });
    res.json({ ...updated, password: undefined });
  });

  app.delete("/api/v1/admin/users/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  });

  app.get("/api/v1/admin/revenue/pools", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const pools = await prisma.territoryPool.findMany({ orderBy: { code: "asc" } });
    res.json(pools);
  });

  app.post("/api/v1/admin/revenue/pools", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { code, country, currency } = req.body;
    const pool = await prisma.territoryPool.create({
      data: { code, country, currency }
    });
    res.json(pool);
  });

  app.get("/api/v1/admin/revenue/pool-check/:country", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const pool = await prisma.territoryPool.findUnique({ where: { code: req.params.country } });
    res.json({ active: !!pool, currency: pool?.currency, country: req.params.country });
  });

  app.get("/api/v1/admin/content/pending-albums", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const albums = await prisma.album.findMany({
      where: { status: "PENDING" },
      include: { creator: { select: { id: true, name: true } }, tracks: true }
    });
    res.json(albums);
  });

  app.put("/api/v1/admin/content/albums/:id/approve", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const album = await prisma.album.update({
      where: { id: req.params.id },
      data: { status: "APPROVED" }
    });
    res.json(album);
  });

  app.put("/api/v1/admin/content/albums/:id/reject", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { reason } = req.body;
    const album = await prisma.album.update({
      where: { id: req.params.id },
      data: { status: "REJECTED" }
    });
    res.json(album);
  });

  app.get("/api/v1/admin/ads/pending", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    // Return empty for now - implement when ad system is ready
    res.json([]);
  });

  app.get("/api/v1/admin/ads/active", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    res.json([]);
  });

  app.get("/api/v1/admin/codes/analytics", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const totalCodes = await prisma.redemptionCode.count();
    const redeemedCodes = await prisma.redemptionCode.count({ where: { status: "REDEEMED" } });
    res.json({ total: totalCodes, redeemed: redeemedCodes, active: totalCodes - redeemedCodes });
  });

  app.get("/api/v1/admin/payments/providers", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    res.json([
      { id: "stripe", name: "Stripe", status: "active" },
      { id: "paystack", name: "Paystack", status: "active" }
    ]);
  });

  // ===== ADMIN STOREFRONT ROUTES =====
  app.get("/api/v1/admin/storefront/segments", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const segments = await prisma.segment.findMany({
      include: { items: { include: { track: true, album: true } } },
      orderBy: { order: "asc" }
    });
    res.json(segments);
  });

  app.post("/api/v1/admin/storefront/segment", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { title, placement, type, layout, order, isActive, isRandom, isAiCurated, targetRegions } = req.body;
    if (!title) return res.status(400).json({ message: "Title is required" });
    const segment = await prisma.segment.create({
      data: {
        title,
        placement: placement || "DASHBOARD",
        type: type || "MIX",
        layout: layout || "carousel",
        order: order || 0,
        isActive: isActive !== false,
        isRandom: isRandom || false,
        isAiCurated: isAiCurated || false,
        targetRegions: targetRegions || null
      }
    });
    res.json(segment);
  });

  app.put("/api/v1/admin/storefront/segment/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { title, placement, type, layout, order, isActive, isRandom, isAiCurated, targetRegions } = req.body;
    const segment = await prisma.segment.update({
      where: { id: req.params.id },
      data: { title, placement, type, layout, order, isActive, isRandom, isAiCurated, targetRegions }
    });
    res.json(segment);
  });

  app.delete("/api/v1/admin/storefront/segment/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    await prisma.segment.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  });

  app.post("/api/v1/admin/storefront/segment/:id/items", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { trackId, albumId, order } = req.body;
    const item = await prisma.segmentItem.create({
      data: {
        segmentId: req.params.id,
        trackId: trackId || null,
        albumId: albumId || null,
        order: order || 0
      },
      include: { track: true, album: true }
    });
    res.json(item);
  });

  app.delete("/api/v1/admin/storefront/segment/:segmentId/items/:itemId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    await prisma.segmentItem.delete({ where: { id: req.params.itemId } });
    res.json({ success: true });
  });

  // Bulk replace segment items - syncs all items at once
  app.put("/api/v1/admin/storefront/segment/:id/items", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { items } = req.body;
    if (!Array.isArray(items)) return res.status(400).json({ message: "Items array required" });
    
    // Delete existing items (allows clearing all items)
    await prisma.segmentItem.deleteMany({ where: { segmentId: req.params.id } });
    
    // Create new items - validate each has either trackId or albumId
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const trackId = item.trackId || null;
      const albumId = item.albumId || null;
      
      // Skip items that have neither trackId nor albumId
      if (!trackId && !albumId) continue;
      
      await prisma.segmentItem.create({
        data: {
          segmentId: req.params.id,
          trackId,
          albumId,
          order: i,
        },
      });
    }
    
    // Return updated segment with items
    const segment = await prisma.segment.findUnique({
      where: { id: req.params.id },
      include: { items: { include: { track: true, album: true } } },
    });
    res.json(segment);
  });

  // Hero Slides CRUD
  app.get("/api/v1/admin/storefront/hero", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const slides = await prisma.heroSlide.findMany({ orderBy: { order: "asc" } });
    res.json(slides);
  });

  app.post("/api/v1/admin/storefront/hero", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { type, title, subtitle, description, image, badge, primaryCta, secondaryCta, stats, order, isActive, targetRegions } = req.body;
    if (!title) return res.status(400).json({ message: "Title is required" });
    const slide = await prisma.heroSlide.create({
      data: {
        type: type || "album",
        title,
        subtitle: subtitle || "",
        description,
        image: image || "https://via.placeholder.com/1920x1080?text=Hero+Slide",
        badge,
        primaryCta,
        secondaryCta,
        stats,
        order: order || 0,
        isActive: isActive !== false,
        targetRegions
      }
    });
    res.json(slide);
  });

  app.put("/api/v1/admin/storefront/hero/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    const { type, title, subtitle, description, image, badge, primaryCta, secondaryCta, stats, order, isActive, targetRegions } = req.body;
    const slide = await prisma.heroSlide.update({
      where: { id: req.params.id },
      data: { type, title, subtitle, description, image, badge, primaryCta, secondaryCta, stats, order, isActive, targetRegions }
    });
    res.json(slide);
  });

  app.delete("/api/v1/admin/storefront/hero/:id", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    await prisma.heroSlide.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  });

  // ===== DEVOPS ROUTES =====
  app.get("/api/v1/devops/deployments", authMiddleware, async (req, res) => {
    res.json([{ id: "1", version: "1.0.0", status: "deployed", timestamp: new Date().toISOString() }]);
  });

  app.get("/api/v1/devops/health", async (_req, res) => {
    res.json({ database: "healthy", cache: "healthy", storage: "healthy" });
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

  app.get("/api/v1/market/patronage/listings", async (_req, res) => {
    const listings = await prisma.patronageListing.findMany({
      where: { status: "ACTIVE" },
      include: { tiers: true, creator: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(listings);
  });

  // POST /market/patronage/purchase - Purchase a patronage tier
  app.post("/api/v1/market/patronage/purchase", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { tierId, recurring } = req.body;
    try {
      const tier = await prisma.patronageTier.findUnique({
        where: { id: tierId },
        include: { listing: { include: { creator: true } } }
      });
      if (!tier) return res.status(404).json({ message: "Tier not found" });
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const price = Number(tier.price);
      const currency = tier.currency || 'USD';
      let balance = 0;
      if (currency === 'USD') balance = Number(wallet.purchasesBalance || 0);
      else {
        const localBal = (wallet.localBalances as any)?.[currency];
        balance = localBal?.purchases || 0;
      }
      if (balance < price) return res.status(400).json({ message: "Insufficient balance" });
      if (currency === 'USD') {
        await prisma.wallet.update({ where: { id: wallet.id }, data: { purchasesBalance: { decrement: price } } });
      } else {
        const localBalances = (wallet.localBalances as any) || {};
        if (localBalances[currency]) localBalances[currency].purchases -= price;
        await prisma.wallet.update({ where: { id: wallet.id }, data: { localBalances } });
      }
      const durationDays = tier.durationDays || 30;
      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const subscription = await prisma.patronageSubscription.create({
        data: {
          userId: user.id,
          tierId: tier.id,
          listingId: tier.listingId,
          status: 'ACTIVE',
          startDate,
          endDate,
          recurring: recurring || false,
          amountPaid: price,
          currency
        }
      });
      await prisma.transaction.create({
        data: { walletId: wallet.id, type: 'PATRONAGE_PURCHASE', amount: price, currency, status: 'COMPLETED', description: `Subscribed to ${tier.name}` }
      });
      res.json({ success: true, subscription });
    } catch (error) {
      console.error("Patronage purchase error:", error);
      res.status(500).json({ message: "Failed to purchase patronage tier" });
    }
  });

  // Featured Patronage Listings for Discover Page (with territory filtering)
  app.get("/api/v1/patronage/featured", optionalAuthMiddleware, async (req, res) => {
    try {
      const user = (req as any).user;
      const userPoolCode = user?.homeCountry || "GL";
      
      const listings = await prisma.patronageListing.findMany({
        where: { 
          status: "ACTIVE",
          featuredOnDiscover: true,
          OR: [
            { poolCode: userPoolCode },
            { poolCode: "GL" }
          ]
        },
        include: { tiers: true, creator: { select: { id: true, name: true, avatar: true } } },
        orderBy: { featuredOrder: "asc" }
      });
      res.json(listings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch featured listings" });
    }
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

  app.get("/api/v1/market/ventures", async (_req, res) => {
    const ventures = await prisma.venture.findMany({
      where: { status: { in: ["FUNDING", "ACTIVE"] } },
      include: { creator: { select: { id: true, name: true, avatar: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(ventures);
  });

  app.get("/api/v1/market/ventures/portfolio", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const keys = await prisma.projectKey.findMany({
      where: { userId: user.id },
      include: { venture: { include: { creator: { select: { id: true, name: true, avatar: true } } } } }
    });
    res.json(keys);
  });

  // POST /market/ventures/purchase - Back a venture (buy nodes/keys)
  app.post("/api/v1/market/ventures/purchase", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { ventureId, currency, fingerprint, quantity = 1 } = req.body;
    try {
      const venture = await prisma.venture.findUnique({ where: { id: ventureId } });
      if (!venture) return res.status(404).json({ message: "Venture not found" });
      if (venture.status !== 'FUNDING') return res.status(400).json({ message: "Venture is not accepting investments" });
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const price = Number(venture.nodePrice || 10) * quantity;
      let balance = 0;
      if (currency === 'USD') balance = Number(wallet.purchasesBalance || 0);
      else if (currency === 'SHC') balance = Number(wallet.shc || 0);
      else {
        const localBal = (wallet.localBalances as any)?.[currency];
        balance = localBal?.purchases || 0;
      }
      if (balance < price) return res.status(400).json({ message: "Insufficient balance" });
      if (currency === 'USD') {
        await prisma.wallet.update({ where: { id: wallet.id }, data: { purchasesBalance: { decrement: price } } });
      } else if (currency === 'SHC') {
        await prisma.wallet.update({ where: { id: wallet.id }, data: { shc: { decrement: price } } });
      } else {
        const localBalances = (wallet.localBalances as any) || {};
        if (localBalances[currency]) localBalances[currency].purchases -= price;
        await prisma.wallet.update({ where: { id: wallet.id }, data: { localBalances } });
      }
      const key = await prisma.projectKey.create({
        data: {
          userId: user.id,
          ventureId: venture.id,
          quantity,
          purchasePrice: price,
          currency,
          fingerprint
        }
      });
      await prisma.venture.update({
        where: { id: ventureId },
        data: { nodesSold: { increment: quantity }, treasuryBalance: { increment: price } }
      });
      await prisma.transaction.create({
        data: { walletId: wallet.id, type: 'VENTURE_INVESTMENT', amount: price, currency, status: 'COMPLETED', description: `Backed ${venture.title}` }
      });
      res.json({ success: true, key });
    } catch (error) {
      console.error("Venture purchase error:", error);
      res.status(500).json({ message: "Failed to purchase venture nodes" });
    }
  });

  app.get("/api/v1/market/ventures/managed", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const ventures = await prisma.venture.findMany({
      where: { OR: [{ creatorId: user.id }, { managerId: user.id }] },
      include: { creator: { select: { id: true, name: true, avatar: true } } }
    });
    res.json(ventures);
  });

  // Manager inject revenue
  app.post("/api/v1/market/manager/inject", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || !user.availableRoles?.includes("manager")) {
      return res.status(403).json({ message: "Manager access required" });
    }
    
    try {
      const { ventureId, grossAmount, currency, source, description } = req.body;
      if (!ventureId || !grossAmount || !source) {
        return res.status(400).json({ message: "ventureId, grossAmount, and source are required" });
      }

      // Validate amount is a positive number
      const parsedAmount = parseFloat(grossAmount);
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({ message: "grossAmount must be a positive number" });
      }

      // Verify user is manager of this venture
      const venture = await prisma.venture.findFirst({
        where: { id: ventureId, managerId: user.id }
      });
      
      if (!venture) {
        return res.status(404).json({ message: "Venture not found or you are not the manager" });
      }

      // Create transaction record
      const transaction = await prisma.ventureTransaction.create({
        data: {
          ventureId,
          type: "INJECTION",
          amount: parsedAmount,
          currency: currency || "USD",
          grossAmount: parsedAmount,
          description: description || `Revenue injection from ${source}`,
          performedBy: user.id
        }
      });

      // Update venture accumulated revenue if there's a field for it
      // For now, just record the transaction
      
      res.json({ 
        success: true, 
        transaction,
        message: "Revenue injected successfully" 
      });
    } catch (error) {
      console.error("Manager inject error:", error);
      res.status(500).json({ message: "Failed to inject revenue" });
    }
  });

  // Get venture report
  app.get("/api/v1/market/ventures/:ventureId/report", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const { ventureId } = req.params;
      
      // Verify access (creator, manager, or investor)
      const venture = await prisma.venture.findFirst({
        where: { 
          id: ventureId,
          OR: [
            { creatorId: user.id },
            { managerId: user.id }
          ]
        },
        include: {
          creator: { select: { id: true, name: true, avatar: true } },
          manager: { select: { id: true, name: true, avatar: true } },
          transactions: { orderBy: { timestamp: "desc" }, take: 50 }
        }
      });
      
      if (!venture) {
        return res.status(404).json({ message: "Venture not found or access denied" });
      }

      // Calculate totals
      const totalInjected = venture.transactions
        .filter(t => t.type === "INJECTION")
        .reduce((sum, t) => sum + parseFloat(t.grossAmount?.toString() || "0"), 0);
      
      const totalDistributed = venture.transactions
        .filter(t => t.type === "DISTRIBUTION")
        .reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0);

      res.json({
        venture: {
          id: venture.id,
          title: venture.title,
          description: venture.description,
          coverArt: venture.coverArt,
          status: venture.status,
          creator: venture.creator,
          manager: venture.manager
        },
        stats: {
          totalInjected,
          totalDistributed,
          netRevenue: totalInjected - totalDistributed,
          transactionCount: venture.transactions.length
        },
        transactionHistory: venture.transactions.map(t => ({
          id: t.id,
          type: t.type,
          amount: parseFloat(t.amount.toString()),
          grossAmount: t.grossAmount ? parseFloat(t.grossAmount.toString()) : null,
          currency: t.currency,
          description: t.description,
          timestamp: t.timestamp
        }))
      });
    } catch (error) {
      console.error("Venture report error:", error);
      res.status(500).json({ message: "Failed to fetch venture report" });
    }
  });

  // ===== MARKET ROUTES =====
  app.get("/api/v1/market/items", async (_req, res) => {
    const items = await prisma.marketItem.findMany({ where: { isActive: true } });
    res.json(items);
  });

  app.get("/api/v1/market/inventory", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    // For now return user's inventory from JSON field
    res.json(user.inventory || []);
  });

  // POST /market/purchase - Purchase a market item
  app.post("/api/v1/market/purchase", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { itemId, quantity = 1, currency = 'SHC' } = req.body;
    try {
      const item = await prisma.marketItem.findUnique({ where: { id: itemId } });
      if (!item) return res.status(404).json({ message: "Item not found" });
      if (!item.isActive) return res.status(400).json({ message: "Item is not available" });
      const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
      if (!wallet) return res.status(400).json({ message: "No wallet found" });
      const price = Number(item.price) * quantity;
      let balance = currency === 'SHC' ? Number(wallet.shc || 0) : Number(wallet.purchasesBalance || 0);
      if (balance < price) return res.status(400).json({ message: "Insufficient balance" });
      const deductField = currency === 'SHC' ? 'shc' : 'purchasesBalance';
      await prisma.wallet.update({ where: { id: wallet.id }, data: { [deductField]: { decrement: price } } });
      const userRecord = await prisma.user.findUnique({ where: { id: user.id } });
      const inventory = (userRecord?.inventory as any[]) || [];
      inventory.push({ itemId, quantity, purchasedAt: new Date() });
      await prisma.user.update({ where: { id: user.id }, data: { inventory } });
      await prisma.transaction.create({
        data: { walletId: wallet.id, type: 'MARKET_PURCHASE', amount: price, currency, status: 'COMPLETED', description: `Purchased ${item.name}` }
      });
      res.json({ success: true, item });
    } catch (error) {
      res.status(500).json({ message: "Failed to purchase item" });
    }
  });

  app.get("/api/v1/admin/market/revenue", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Forbidden" });
    res.json([
      { region: "GLOBAL", revenue: 0, currency: "USD", lastAdjusted: new Date().toISOString() }
    ]);
  });

  // Admin Market Items CRUD
  app.post("/api/v1/admin/market/items", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const item = await prisma.marketItem.create({ data: req.body });
      res.json(item);
    } catch (error) {
      res.status(500).json({ message: "Failed to create market item" });
    }
  });

  app.put("/api/v1/admin/market/items/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const item = await prisma.marketItem.update({
        where: { id: req.params.id },
        data: req.body
      });
      res.json(item);
    } catch (error) {
      res.status(500).json({ message: "Failed to update market item" });
    }
  });

  // Admin Code Vault Config
  app.get("/api/v1/admin/vault/configs", authMiddleware, adminMiddleware, async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.barcodeConfig || [
      { country: 'GLOBAL', isEnabled: true, commissionPercent: 5, minPrice: 0.50, maxPrice: 50.00 }
    ]);
  });

  app.put("/api/v1/admin/vault/configs", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { barcodeConfig: req.body },
        create: { key: 'GLOBAL', barcodeConfig: req.body }
      });
      res.json(config.barcodeConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to update vault configs" });
    }
  });

  app.post("/api/v1/admin/vault/configs", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { country } = req.body;
      if (!country) return res.status(400).json({ message: "Country is required" });
      
      const existingConfig = await prisma.systemConfig.findFirst({ where: { key: 'GLOBAL' } });
      const configs = existingConfig?.barcodeConfig as any[] || [];
      
      // Check for duplicate country - update existing or add new
      const existingIndex = configs.findIndex((c: any) => c.country === country);
      if (existingIndex >= 0) {
        configs[existingIndex] = { ...configs[existingIndex], ...req.body };
      } else {
        configs.push(req.body);
      }
      
      const config = await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { barcodeConfig: configs },
        create: { key: 'GLOBAL', barcodeConfig: configs }
      });
      res.json(config.barcodeConfig);
    } catch (error) {
      res.status(500).json({ message: "Failed to add vault config" });
    }
  });

  // Admin Barcodes/PCID Lookup
  app.get("/api/v1/admin/codes/lookup/:pcid", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const pcid = req.params.pcid;
      // Look for redemption codes or PCID patterns
      const code = await prisma.redemptionCode.findFirst({
        where: { code: { startsWith: pcid } },
        include: { 
          creator: { select: { id: true, name: true, email: true } }
        }
      });
      if (!code) return res.status(404).json({ message: "Code not found" });
      res.json(code);
    } catch (error) {
      res.status(500).json({ message: "Lookup failed" });
    }
  });

  // Admin Finance endpoints
  app.get("/api/v1/admin/finance/airdrop-snapshot", authMiddleware, adminMiddleware, async (_req, res) => {
    try {
      const wallets = await prisma.wallet.findMany({
        include: { user: { select: { id: true, email: true, name: true } } }
      });
      const filteredWallets = wallets.filter(w => Number(w.softLocked || 0) > 0);
      const csv = ['userId,email,name,softLocked']
        .concat(filteredWallets.map(w => `${w.userId},${w.user.email},${w.user.name},${w.softLocked}`))
        .join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=airdrop-snapshot.csv');
      res.send(csv);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate snapshot" });
    }
  });

  // Admin Territories
  app.post("/api/v1/admin/revenue/territories", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const pool = await prisma.territoryPool.create({ data: req.body });
      res.json(pool);
    } catch (error) {
      res.status(500).json({ message: "Failed to create territory" });
    }
  });

  // Admin AI Config
  app.get("/api/v1/admin/ai/config", authMiddleware, adminMiddleware, async (_req, res) => {
    const config = await prisma.systemConfig.findFirst();
    res.json(config?.aiConfig || {});
  });

  // ===== VAULT ROUTES (Shop functionality) =====
  
  // Get vault marketplace listings
  app.get("/api/v1/vault/marketplace", async (req, res) => {
    try {
      const { country } = req.query;
      const whereClause: any = { status: "ACTIVE" };
      if (country) {
        whereClause.targetCountry = { in: ["GLOBAL", country as string] };
      }
      const listings = await prisma.vaultListing.findMany({
        where: whereClause,
        include: {
          album: { select: { id: true, title: true, coverArt: true, artistName: true, type: true } },
          creator: { select: { id: true, name: true } }
        },
        orderBy: { createdAt: "desc" }
      });
      res.json(listings);
    } catch (error) {
      console.error("Vault marketplace error:", error);
      res.status(500).json({ message: "Failed to fetch marketplace" });
    }
  });

  // Mint codes to vault (Creator)
  app.post("/api/v1/vault/mint", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || !user.availableRoles?.includes("creator")) {
      return res.status(403).json({ message: "Creator access required" });
    }
    try {
      const { albumId, quantity, price, currency, targetCountry } = req.body;
      if (!albumId || !quantity || !price) {
        return res.status(400).json({ message: "albumId, quantity, and price are required" });
      }
      
      // Verify album belongs to creator
      const album = await prisma.album.findFirst({
        where: { id: albumId, creatorId: user.id, status: "APPROVED" }
      });
      if (!album) {
        return res.status(404).json({ message: "Album not found or not approved" });
      }

      const batchId = `BATCH-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      // Create the listing
      const listing = await prisma.vaultListing.create({
        data: {
          creatorId: user.id,
          albumId,
          batchId,
          quantity: parseInt(quantity),
          initialQuantity: parseInt(quantity),
          price: parseFloat(price),
          currency: currency || "USD",
          targetCountry: targetCountry || "GLOBAL",
          status: "ACTIVE"
        }
      });

      // Generate redemption codes
      const codes = [];
      for (let i = 0; i < quantity; i++) {
        const code = `SH-${batchId.substr(-8)}-${i.toString().padStart(4, "0")}`;
        codes.push({
          code,
          albumId,
          status: "VAULT" as const,
          listingId: listing.id,
          batchId,
          ownerId: user.id
        });
      }
      
      await prisma.redemptionCode.createMany({ data: codes });
      
      res.json({ success: true, listing, codesGenerated: quantity });
    } catch (error) {
      console.error("Vault mint error:", error);
      res.status(500).json({ message: "Failed to mint codes" });
    }
  });

  // Recall vault listing (Creator)
  app.post("/api/v1/vault/recall/:listingId", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const { listingId } = req.params;
      const listing = await prisma.vaultListing.findFirst({
        where: { id: listingId, creatorId: user.id, status: "ACTIVE" }
      });
      
      if (!listing) {
        return res.status(404).json({ message: "Listing not found or already recalled" });
      }

      // Update listing status
      await prisma.vaultListing.update({
        where: { id: listingId },
        data: { status: "RECALLED" }
      });

      // Update unsold codes back to GENERATED
      await prisma.redemptionCode.updateMany({
        where: { listingId, status: "VAULT" },
        data: { status: "GENERATED", listingId: null }
      });

      res.json({ success: true, message: "Listing recalled" });
    } catch (error) {
      console.error("Vault recall error:", error);
      res.status(500).json({ message: "Failed to recall listing" });
    }
  });

  // Purchase from vault (Shop) - Atomic transaction
  app.post("/api/v1/vault/purchase", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || !user.availableRoles?.includes("shop")) {
      return res.status(403).json({ message: "Shop access required" });
    }
    
    try {
      const { listingId, quantity } = req.body;
      if (!listingId || !quantity || quantity <= 0) {
        return res.status(400).json({ message: "listingId and valid quantity are required" });
      }

      // Atomic transaction for purchase
      const result = await prisma.$transaction(async (tx) => {
        const listing = await tx.vaultListing.findFirst({
          where: { id: listingId, status: "ACTIVE" }
        });
        
        if (!listing) {
          throw new Error("Listing not found or not active");
        }
        
        if (listing.quantity < quantity) {
          throw new Error("Not enough codes available");
        }

        const totalPrice = parseFloat(listing.price.toString()) * quantity;
        
        // Check shop balance
        const wallet = await tx.wallet.findUnique({ where: { userId: user.id } });
        const balance = wallet ? parseFloat(wallet.fiat.toString()) : 0;
        
        if (balance < totalPrice) {
          throw new Error("Insufficient balance");
        }

        // Deduct from shop wallet
        if (wallet) {
          await tx.wallet.update({
            where: { id: wallet.id },
            data: { fiat: { decrement: totalPrice } }
          });
        }

        // Find and transfer codes atomically
        const codes = await tx.redemptionCode.findMany({
          where: { listingId, status: "VAULT" },
          take: quantity,
          orderBy: { createdAt: "asc" }
        });
        
        if (codes.length < quantity) {
          throw new Error("Not enough vault codes available");
        }

        const codeIds = codes.map(c => c.id);
        await tx.redemptionCode.updateMany({
          where: { id: { in: codeIds }, status: "VAULT" },
          data: { ownerId: user.id, status: "SHOP_OWNED" }
        });

        // Update listing quantity
        await tx.vaultListing.update({
          where: { id: listingId },
          data: { quantity: { decrement: quantity } }
        });

        // Create order record
        const order = await tx.vaultOrder.create({
          data: {
            shopId: user.id,
            listingId,
            quantity,
            totalPrice,
            currency: listing.currency,
            status: "COMPLETED"
          }
        });

        return { order, codesTransferred: quantity };
      });

      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("Vault purchase error:", error);
      res.status(400).json({ message: error.message || "Failed to purchase codes" });
    }
  });

  // Get shop inventory (purchased codes)
  app.get("/api/v1/vault/inventory", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      // Get codes owned by shop (only SHOP_OWNED status)
      const codes = await prisma.redemptionCode.findMany({
        where: { ownerId: user.id, status: "SHOP_OWNED" },
        include: {
          album: { select: { id: true, title: true, coverArt: true, artistName: true, type: true } }
        }
      });

      // Group by album/batch
      const inventory: Record<string, any> = {};
      for (const code of codes) {
        const key = code.batchId || code.albumId;
        if (!inventory[key]) {
          inventory[key] = {
            batchId: code.batchId,
            album: code.album,
            codes: [],
            quantity: 0
          };
        }
        inventory[key].codes.push(code);
        inventory[key].quantity++;
      }

      res.json(Object.values(inventory));
    } catch (error) {
      console.error("Vault inventory error:", error);
      res.status(500).json({ message: "Failed to fetch inventory" });
    }
  });

  // Get shop orders
  app.get("/api/v1/vault/orders", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const orders = await prisma.vaultOrder.findMany({
        where: { shopId: user.id },
        orderBy: { createdAt: "desc" }
      });
      res.json(orders);
    } catch (error) {
      console.error("Vault orders error:", error);
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  // Get vault config (Admin)
  app.get("/api/v1/vault/config", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Admin access required" });
    
    try {
      const configs = await prisma.vaultConfig.findMany();
      res.json(configs);
    } catch (error) {
      console.error("Vault config error:", error);
      res.status(500).json({ message: "Failed to fetch config" });
    }
  });

  // Update vault config (Admin)
  app.put("/api/v1/vault/config", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Admin access required" });
    
    try {
      const { country, isEnabled, commissionPercent, minPrice, maxPrice } = req.body;
      if (!country) return res.status(400).json({ message: "Country is required" });
      
      const config = await prisma.vaultConfig.upsert({
        where: { country },
        update: { isEnabled, commissionPercent, minPrice, maxPrice },
        create: { country, isEnabled, commissionPercent, minPrice, maxPrice }
      });
      res.json(config);
    } catch (error) {
      console.error("Vault config update error:", error);
      res.status(500).json({ message: "Failed to update config" });
    }
  });

  // ===== CREATOR CONTENT ROUTES =====
  // GET /content/my-releases - Get creator's own content
  app.get("/api/v1/content/my-releases", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    try {
      const albums = await prisma.album.findMany({
        where: { creatorId: user.id },
        include: { tracks: true },
        orderBy: { createdAt: "desc" }
      });
      res.json(albums);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch releases" });
    }
  });

  // GET /content/stats/codes - Get code redemption stats for creator
  app.get("/api/v1/content/stats/codes", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    try {
      const codes = await prisma.redemptionCode.findMany({
        where: { creatorId: user.id },
        orderBy: { createdAt: "desc" }
      });
      const total = codes.length;
      const redeemed = codes.filter(c => c.status === 'REDEEMED').length;
      const active = codes.filter(c => c.status === 'ACTIVE').length;
      res.json({ total, redeemed, active, codes: codes.slice(0, 100) });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch code stats" });
    }
  });

  // POST /content/redeem - Redeem a content access code
  app.post("/api/v1/content/redeem", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user) return res.status(401).json({ message: "Not authenticated" });
    const { code } = req.body;
    if (!code || typeof code !== 'string') return res.status(400).json({ message: "Code is required" });
    try {
      const redemptionCode = await prisma.redemptionCode.findFirst({
        where: { code, status: 'ACTIVE' }
      });
      if (!redemptionCode) return res.status(400).json({ message: "Invalid or expired code" });
      await prisma.redemptionCode.update({
        where: { id: redemptionCode.id },
        data: { status: 'REDEEMED', redeemedBy: user.id, redeemedAt: new Date() }
      });
      if (redemptionCode.albumId) {
        const existingItem = await prisma.libraryItem.findFirst({ where: { userId: user.id, albumId: redemptionCode.albumId } });
        if (!existingItem) {
          await prisma.libraryItem.create({ data: { userId: user.id, albumId: redemptionCode.albumId, type: 'ALBUM', source: 'REDEEMED' } });
        }
      }
      res.json({ success: true, albumId: redemptionCode.albumId });
    } catch (error) {
      res.status(500).json({ message: "Failed to redeem code" });
    }
  });

  // ===== UPLOAD ROUTES (Stubs for now) =====
  app.post("/api/v1/upload/album", authMiddleware, async (req, res) => {
    const user = (req as any).user;
    if (!user || !user.availableRoles?.includes("creator")) {
      return res.status(403).json({ message: "Creator access required" });
    }
    const { title, artistName, coverArt, genre, releaseDate, year, type, tracks } = req.body;
    const currentYear = new Date().getFullYear().toString();
    const album = await prisma.album.create({
      data: {
        title,
        artistName: artistName || user.name,
        coverArt,
        genre,
        year: year || currentYear,
        type: type || "ALBUM",
        creatorId: user.id,
        slug: title.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now(),
        status: "PENDING"
      }
    });
    res.json(album);
  });

  // ===== ADMIN VENTURES ROUTES =====
  
  // Create system venture
  app.post("/api/v1/market/admin/ventures/create", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { title, type, scope, fundingGoal, keyPrice, totalKeys, baseCurrency, forceLocalCurrency, 
              description, creatorId, coverArt, presentationMedia, incomeConfig, allowMultipleKeys, maxKeysPerUser } = req.body;
      
      // Verify creator exists by SCI
      const creator = await prisma.user.findFirst({
        where: { OR: [{ id: creatorId }, { sci: creatorId }] }
      });
      if (!creator) return res.status(404).json({ message: "Creator not found" });

      const venture = await prisma.venture.create({
        data: {
          title,
          type: type || "ALBUM",
          scope: scope || "PROJECT",
          description: description || "",
          fundingGoal: parseFloat(fundingGoal) || 5000,
          keyPrice: parseFloat(keyPrice) || 10,
          totalKeys: parseInt(totalKeys) || 500,
          baseCurrency: baseCurrency || "USD",
          forceLocalCurrency: forceLocalCurrency || false,
          coverArt: coverArt || "",
          status: "FUNDING",
          creatorId: creator.id,
          allowMultipleKeys: allowMultipleKeys || false,
          maxKeysPerUser: maxKeysPerUser || 1,
          keysSold: 0,
          currentFunding: 0,
          revenueAccrued: 0
        }
      });
      res.json(venture);
    } catch (error) {
      console.error("Create venture error:", error);
      res.status(500).json({ message: "Failed to create venture" });
    }
  });

  // Update venture status
  app.put("/api/v1/admin/ventures/status/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { status } = req.body;
      const venture = await prisma.venture.update({
        where: { id: req.params.id },
        data: { status }
      });
      res.json(venture);
    } catch (error) {
      res.status(500).json({ message: "Failed to update venture status" });
    }
  });

  // Update venture details
  app.put("/api/v1/market/admin/ventures/:id/details", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { title, description, roiProjection, targetDemographics, allowMultipleKeys, maxKeysPerUser } = req.body;
      const venture = await prisma.venture.update({
        where: { id: req.params.id },
        data: { 
          title,
          description,
          roiProjection,
          targetDemographics,
          allowMultipleKeys,
          maxKeysPerUser
        }
      });
      res.json(venture);
    } catch (error) {
      res.status(500).json({ message: "Failed to update venture details" });
    }
  });

  // Link venture to content
  app.put("/api/v1/market/admin/ventures/:id/link", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { contentId, divertPercent } = req.body;
      const venture = await prisma.venture.update({
        where: { id: req.params.id },
        data: { 
          publishedContentId: contentId,
          yieldDivertPercent: divertPercent || 20
        }
      });
      res.json(venture);
    } catch (error) {
      res.status(500).json({ message: "Failed to link content" });
    }
  });

  // Inject external revenue (transactional)
  app.post("/api/v1/market/admin/ventures/inject", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { ventureId, amount, source } = req.body;
      const parsedAmount = parseFloat(amount) || 0;
      if (parsedAmount <= 0) return res.status(400).json({ message: "Invalid amount" });

      const result = await prisma.$transaction(async (tx) => {
        const venture = await tx.venture.findUnique({ where: { id: ventureId } });
        if (!venture) throw new Error("Venture not found");

        // Calculate per-key yield
        const keysSold = venture.keysSold || 1;
        const perKeyAmount = parsedAmount / keysSold;
        const currentYield = parseFloat(venture.currentYieldPerKey?.toString() || "0");

        await tx.venture.update({
          where: { id: ventureId },
          data: { 
            revenueAccrued: { increment: parsedAmount },
            currentYieldPerKey: currentYield + perKeyAmount
          }
        });

        return { perKeyAmount };
      });

      res.json({ success: true, message: "Revenue injected", perKeyYield: result.perKeyAmount });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to inject revenue" });
    }
  });

  // Manual add node holder (transactional with constraints)
  app.post("/api/v1/market/admin/ventures/manual-add", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { ventureId, userId } = req.body;
      if (!ventureId || !userId) return res.status(400).json({ message: "ventureId and userId required" });

      await prisma.$transaction(async (tx) => {
        const venture = await tx.venture.findUnique({ where: { id: ventureId } });
        if (!venture) throw new Error("Venture not found");

        // Check totalKeys constraint
        if (venture.keysSold >= venture.totalKeys) {
          throw new Error("All keys have been sold");
        }

        // Check for existing holding and maxKeysPerUser constraint
        const existing = await tx.ventureKey.findFirst({
          where: { ventureId, userId }
        });
        
        const maxKeys = venture.maxKeysPerUser || 1;
        if (existing && !venture.allowMultipleKeys) {
          throw new Error("User already owns a key and multiple keys not allowed");
        }
        if (existing && existing.quantity >= maxKeys) {
          throw new Error(`User already owns maximum allowed keys (${maxKeys})`);
        }
        
        if (existing) {
          await tx.ventureKey.update({
            where: { id: existing.id },
            data: { quantity: { increment: 1 } }
          });
        } else {
          await tx.ventureKey.create({
            data: {
              ventureId,
              userId,
              quantity: 1,
              purchasePrice: 0,
              purchaseCurrency: venture.baseCurrency || "USD"
            }
          });
        }

        await tx.venture.update({
          where: { id: ventureId },
          data: { keysSold: { increment: 1 } }
        });
      });

      res.json({ success: true, message: "Node assigned" });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to assign node" });
    }
  });

  // Treasury distribution (transactional)
  app.post("/api/v1/market/admin/ventures/:id/treasury/distribute", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { currency } = req.body;

      const result = await prisma.$transaction(async (tx) => {
        const venture = await tx.venture.findUnique({ where: { id: req.params.id } });
        if (!venture) throw new Error("Venture not found");

        const treasuryBalance = Number(venture.revenueAccrued || 0);
        if (treasuryBalance <= 0) throw new Error("No treasury balance");

        // Get all key holders
        const keys = await tx.ventureKey.findMany({ where: { ventureId: venture.id } });
        const totalKeys = keys.reduce((sum, k) => sum + k.quantity, 0) || 1;
        const perKeyPayout = treasuryBalance / totalKeys;

        // Credit each holder's wallet atomically
        for (const key of keys) {
          const payout = perKeyPayout * key.quantity;
          await tx.wallet.upsert({
            where: { userId: key.userId },
            update: { fiat: { increment: payout } },
            create: { userId: key.userId, fiat: payout, softLocked: 0, shc: 0, lockedShc: 0 }
          });
        }

        // Reset venture revenue
        await tx.venture.update({
          where: { id: venture.id },
          data: { revenueAccrued: 0 }
        });

        return { treasuryBalance, baseCurrency: venture.baseCurrency };
      });

      res.json({ success: true, distributed: result.treasuryBalance, baseCurrency: result.baseCurrency });
    } catch (error: any) {
      console.error("Treasury distribution error:", error);
      res.status(400).json({ message: error.message || "Failed to distribute treasury" });
    }
  });

  // Revenue adjustment for shield (matches frontend: type, amount, action)
  app.post("/api/v1/admin/market/revenue/adjust", authMiddleware, adminMiddleware, async (req, res) => {
    try {
      const { type, amount, action } = req.body;
      // Store adjustment in system config ledger
      const config = await prisma.systemConfig.findFirst({ where: { key: 'GLOBAL' } });
      const ledger = (config?.revenueLedger as any[]) || [];
      ledger.push({
        type,
        amount: parseFloat(amount) || 0,
        action,
        timestamp: new Date().toISOString()
      });
      
      await prisma.systemConfig.upsert({
        where: { key: 'GLOBAL' },
        update: { revenueLedger: ledger },
        create: { key: 'GLOBAL', revenueLedger: ledger }
      });
      
      res.json({ success: true, message: "Revenue adjusted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to adjust revenue" });
    }
  });

  // ===== HEALTH CHECK =====
  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  return httpServer;
}
