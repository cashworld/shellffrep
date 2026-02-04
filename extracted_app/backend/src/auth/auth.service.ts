
import { Injectable, UnauthorizedException, ConflictException, ForbiddenException, Inject, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import * as bcrypt from 'bcrypt';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private emailService: EmailService,
    private prisma: PrismaService,
    private httpService: HttpService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  // --- Registration ---
  async register(registerDto: RegisterDto) {
    // 1. Verify Captcha (Security)
    const isCaptchaValid = await this.verifyCaptcha(registerDto.captchaToken || '');
    if (!isCaptchaValid) {
        throw new ForbiddenException('Invalid captcha verification');
    }

    const existing = await this.usersService.findOne(registerDto.email);
    if (existing) {
      throw new ConflictException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);
    
    // Handle uniqueness if provided
    if (registerDto.handle) {
        const handleExists = await this.prisma.user.findUnique({ where: { handle: registerDto.handle } });
        if (handleExists) {
            throw new ConflictException(`Handle ${registerDto.handle} is already taken.`);
        }
    }

    // --- UNIFIED HIERARCHY ENFORCEMENT ---
    // All users start as listeners.
    const roles: string[] = ['listener'];
    const primaryRole = 'listener';

    const user = await this.usersService.createUser({
      ...registerDto,
      password: hashedPassword,
      role: primaryRole,
      availableRoles: roles,
      // Default false for security
      isEmailVerified: false, 
      // handle is passed directly from DTO, if null it remains null until set by user
      avatar: `https://ui-avatars.com/api/?name=${registerDto.name}&background=random`,
      contentPreferences: { music: true, movies: true, audiobooks: true } as Prisma.InputJsonValue,
      ticketWallet: { balance: 0, localBalances: {}, history: [] } as Prisma.InputJsonValue
    });

    // Generate Verification Token
    const verificationToken = this.jwtService.sign(
        { sub: user.id, email: user.email, type: 'email_verification' },
        { expiresIn: '24h', secret: this.configService.get('JWT_SECRET') } // Use specific secret in prod
    );

    // Send Email (Async)
    // Assuming emailService has a generic send method or we add a specific verification one
    // For now, we simulate or reuse OTP logic if specific template unavailable
    this.logger.log(`Generated Verification Link for ${user.email}: /auth/verify-email?token=${verificationToken}`);
    // await this.emailService.sendVerificationEmail(user.email, verificationToken); 

    return {
        message: 'Registration successful. Please check your email to verify your account.',
        requireVerification: true
    };
  }
  
  async verifyEmail(token: string) {
      try {
          const payload = this.jwtService.verify(token, {
              secret: this.configService.get('JWT_SECRET')
          });

          if (payload.type !== 'email_verification') throw new Error('Invalid token type');

          const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
          if (!user) throw new NotFoundException('User not found');
          if (user.isEmailVerified) return { message: 'Email already verified' };

          await this.prisma.user.update({
              where: { id: user.id },
              data: { isEmailVerified: true }
          });

          return { message: 'Email verified successfully. You can now login.' };
      } catch (e) {
          throw new BadRequestException('Invalid or expired verification token');
      }
  }

  // --- Upgrade to Creator ---
  async upgradeToCreator(userId: string, artistName: string, handle?: string) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      
      if (user.availableRoles.includes('creator')) {
          return { sci: user.sci, updatedRoles: user.availableRoles, handle: user.handle };
      }

      const sci = `SCI-${Math.floor(10000 + Math.random() * 90000)}`;
      const updatedRoles = [...user.availableRoles, 'creator'];

      let newHandle = user.handle;

      // Logic: If handle provided, try to use it. If not, and user has no handle, generate one.
      if (handle && handle !== user.handle) {
          const exists = await this.prisma.user.findUnique({ where: { handle } });
          if (exists) throw new ConflictException(`Handle ${handle} is already taken.`);
          newHandle = handle;
      } else if (!newHandle) {
          // Auto-generate handle from artist name if missing to ensure data integrity
          const base = artistName.toLowerCase().replace(/[^a-z0-9]/g, '');
          const randomSuffix = Math.floor(1000 + Math.random() * 9000);
          newHandle = `@${base}${randomSuffix}`;
      }

      const updated = await this.prisma.user.update({
          where: { id: userId },
          data: {
              sci,
              availableRoles: updatedRoles,
              handle: newHandle
          }
      });
      
      return { sci: updated.sci, updatedRoles: updated.availableRoles, handle: updated.handle };
  }

  // --- Login ---
  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersService.findOne(email);
    
    if (user && (await bcrypt.compare(pass, user.password))) {
      // CRITICAL: Enforce Email Verification
      if (!user.isEmailVerified && user.role !== 'admin') { // Admins bypass for initial seed
          throw new ForbiddenException('Email not verified. Please check your inbox.');
      }

      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any, ip: string, userAgent: string) {
    // Enforce Device Limit (Max 2 concurrent sessions)
    const activeSessions = await this.prisma.session.findMany({
        where: { userId: user.id },
        orderBy: { lastActive: 'asc' }
    });

    const MAX_SESSIONS = 2;
    if (activeSessions.length >= MAX_SESSIONS) {
        const oldestSession = activeSessions[0];
        await this.prisma.session.delete({ where: { id: oldestSession.id } });
    }

    // 1. Create Session
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        ip: ip || 'unknown',
        device: userAgent || 'unknown',
        lastActive: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      }
    });

    // 2. Generate Tokens
    const tokens = await this.getTokens(user.id, user.email, user.role, session.id);
    
    await this.updateSessionRefreshToken(session.id, tokens.refresh_token);

    return {
      ...tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        handle: user.handle, // Include handle
        role: user.role, // Default/Primary
        availableRoles: user.availableRoles, // List for context switching
        avatar: user.avatar
      }
    };
  }

  // --- Logout ---
  async logout(userId: string, sessionId: string) {
    if (sessionId) {
      await this.prisma.session.deleteMany({
        where: { id: sessionId, userId: userId }
      });
    }
    return true;
  }

  // --- Refresh Tokens ---
  async refreshTokens(userId: string, rt: string) {
    const decoded = this.jwtService.decode(rt) as any;
    const sessionId = decoded?.sessionId;

    if (!sessionId) throw new ForbiddenException('Invalid Token Structure');

    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session || !session.hashedRefreshToken) throw new ForbiddenException('Session Expired or Revoked');

    const rtMatches = await bcrypt.compare(rt, session.hashedRefreshToken);
    if (!rtMatches) throw new ForbiddenException('Access Denied');

    const tokens = await this.getTokens(userId, decoded.email, decoded.role, sessionId);
    await this.updateSessionRefreshToken(sessionId, tokens.refresh_token);

    return tokens;
  }

  async updateSessionRefreshToken(sessionId: string, refreshToken: string) {
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { 
          hashedRefreshToken: hash,
          lastActive: new Date()
      },
    });
  }

  async getTokens(userId: string, email: string, role: string, sessionId: string) {
    const [at, rt] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, role, sessionId },
        {
          secret: this.configService.getOrThrow<string>('JWT_SECRET'),
          expiresIn: '15m',
          audience: 'shellff-api',
          issuer: 'shellff-auth',
        },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, role, sessionId },
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: '7d',
          audience: 'shellff-api',
          issuer: 'shellff-auth',
        },
      ),
    ]);

    return {
      access_token: at,
      refresh_token: rt,
    };
  }

  // --- OTP & Email ---
  
  async sendOtp(email: string) {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      await this.cacheManager.set(`otp:${email}`, code, 300000); // 5 min TTL
      await this.emailService.sendOtp(email, code);
      return 'OTP Sent'; 
  }

  async verifyOtp(email: string, code: string): Promise<boolean> {
      const storedCode = await this.cacheManager.get(`otp:${email}`);
      if (storedCode && storedCode === code) {
          return true;
      }
      return false;
  }

  async requestPasswordReset(email: string) {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      await this.cacheManager.set(`otp:${email}`, code, 300000); 
      await this.emailService.sendPasswordReset(email, code);
      return 'Reset Code Sent';
  }

  async updatePassword(email: string, newPass: string) {
      const user = await this.usersService.findOne(email);
      if (!user) throw new NotFoundException('User not found');
      
      const hashedPassword = await bcrypt.hash(newPass, 10);
      await this.prisma.user.update({
          where: { email },
          data: { password: hashedPassword }
      });
      
      await this.prisma.session.deleteMany({ where: { userId: user.id } });
      await this.cacheManager.del(`otp:${email}`);
  }

  private async verifyCaptcha(token: string): Promise<boolean> {
      if (process.env.NODE_ENV !== 'production' && token === 'mock-token') return true;
      if (!token) {
          this.logger.warn('Registration attempt without captcha token');
          return false;
      }

      const secret = this.configService.get<string>('CAPTCHA_SECRET');
      if (!secret) {
          // Fail open in development if secret missing, fail closed in prod
          return process.env.NODE_ENV !== 'production';
      }

      try {
          // Supporting hCaptcha / reCAPTCHA standard siteverify
          const verifyUrl = 'https://hcaptcha.com/siteverify'; // Or google
          const response = await firstValueFrom(
              this.httpService.post(verifyUrl, new URLSearchParams({
                  secret: secret,
                  response: token
              }))
          );
          
          return response.data.success;
      } catch (error) {
          this.logger.error('CAPTCHA verification failed', error);
          return false;
      }
  }
}
