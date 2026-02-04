
import { Controller, Post, Get, Body, Query, HttpCode, HttpStatus, UseGuards, Request, UnauthorizedException, Res } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Throttle } from '@nestjs/throttler';
import { LoginDto, RegisterDto, UpgradeDto, StepUpDto } from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 3, ttl: 60000 } }) // 3 requests per minute (Account Creation Spam)
  async register(@Body() registerDto: RegisterDto) { 
    return this.authService.register(registerDto); 
  }

  @Get('verify-email')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify email address via token' })
  @ApiQuery({ name: 'token', required: true })
  async verifyEmail(@Query('token') token: string) {
      return this.authService.verifyEmail(token);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute (Brute Force Protection)
  async login(@Body() loginDto: LoginDto, @Request() req, @Res({ passthrough: true }) res: Response) {
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    // Note: validateUser throws Forbidden if email not verified
    if (!user) throw new UnauthorizedException('Invalid credentials');
    
    const loginData = await this.authService.login(user, req.ip, req.headers['user-agent']);
    
    // Set Secure Cookies
    const isProd = process.env.NODE_ENV === 'production';
    
    res.cookie('access_token', loginData.access_token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict', // Protect against CSRF
      maxAge: 15 * 60 * 1000, // 15m
      path: '/'
    });

    res.cookie('refresh_token', loginData.refresh_token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict', // Protect against CSRF
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7d
      path: '/api/auth/refresh' // Limit scope if possible, or '/'
    });

    return { 
        user: loginData.user,
        message: 'Login successful'
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Request() req, @Res({ passthrough: true }) res: Response) {
      // Best effort logout from DB
      if (req.user) {
          await this.authService.logout(req.user.userId, req.user.sessionId);
      }
      
      res.clearCookie('access_token', { 
        httpOnly: true, 
        secure: process.env.NODE_ENV === 'production', 
        sameSite: 'strict', 
        path: '/' 
      });
      
      res.clearCookie('refresh_token', { 
        httpOnly: true, 
        secure: process.env.NODE_ENV === 'production', 
        sameSite: 'strict', 
        path: '/api/auth/refresh' 
      });
      
      return;
  }
  
  @UseGuards(AuthGuard('jwt'))
  @Post('upgrade')
  @ApiBearerAuth()
  @Throttle({ default: { limit: 3, ttl: 3600000 } }) // 3 per hour (Heavy DB operation)
  @ApiOperation({ summary: 'Upgrade user to Creator role (Initialize Studio)' })
  async upgrade(@Request() req, @Body() body: UpgradeDto) {
      return this.authService.upgradeToCreator(req.user.userId, body.artistName, body.handle);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('step-up')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60000 } }) // 3 per minute (Sensitive security action)
  @ApiOperation({ summary: 'Re-verify password for a high-risk action' })
  async stepUp(@Request() req, @Body() body: StepUpDto) {
      const isValid = await this.authService.validateUser(req.user.email, body.password);
      if (!isValid) throw new UnauthorizedException('Step-up verification failed');
      
      // Update session timestamp in JWT or store 'lastVerified' in Redis
      return { success: true, timestamp: Date.now() };
  }
}
