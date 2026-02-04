




import { Controller, Get, Delete, Post, Param, Body, UseGuards, Request, UseInterceptors, UploadedFile, ParseFilePipeBuilder, HttpStatus, BadRequestException, Put, NotFoundException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { StorageService } from '../storage/storage.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { ComplianceService } from '../compliance/compliance.service';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('users')
export class UsersController {
  constructor(
      private readonly usersService: UsersService,
      private readonly storageService: StorageService,
      private readonly prisma: PrismaService,
      private readonly complianceService: ComplianceService
  ) {}

  @Get(':id/public')
  @ApiOperation({ summary: 'Get public profile for any user' })
  async getPublicProfile(@Param('id') id: string) {
      return this.usersService.getPublicProfile(id);
  }

  @Get('lookup/sci/:sci')
  @ApiOperation({ summary: 'Lookup user by Shellff Creator ID' })
  async lookupBySci(@Param('sci') sci: string) {
      const user = await this.prisma.user.findUnique({
          where: { sci },
          select: { id: true, name: true, avatar: true, sci: true, handle: true }
      });
      if (!user) throw new NotFoundException('Creator not found');
      return user;
  }
  
  @Post('check-handle')
  @ApiOperation({ summary: 'Check if handle is available' })
  async checkHandle(@Body() body: { handle: string }) {
      return this.usersService.checkHandleAvailability(body.handle);
  }

  @Post('preferences')
  async updatePrefs(@Request() req, @Body() body: { contentPreferences?: any, privacySettings?: any }) {
      return this.usersService.updatePreferences(req.user.userId, body.contentPreferences, body.privacySettings);
  }

  // --- Ghost Identity Endpoints ---
  @Post('ghosts')
  @ApiOperation({ summary: 'Create a Ghost Identity' })
  async createGhost(@Request() req, @Body() body: { handle: string, displayName: string, avatar: string }) {
      return this.usersService.createGhostIdentity(req.user.userId, body);
  }

  @Get('ghosts')
  @ApiOperation({ summary: 'List user Ghost Identities' })
  async getGhosts(@Request() req) {
      return this.usersService.getGhostIdentities(req.user.userId);
  }

  @Delete('ghosts/:id')
  async deleteGhost(@Request() req, @Param('id') id: string) {
      return this.usersService.deleteGhostIdentity(req.user.userId, id);
  }
  
  // --- End Ghost Identity Endpoints ---

  @Post('earning-mode')
  async toggleEarning(@Request() req, @Body() body: { mode: boolean }) {
      const user = await this.prisma.user.findUnique({ where: { id: req.user.userId } });
      const patronage = (user.patronage as any) || {};
      return this.prisma.user.update({
          where: { id: req.user.userId },
          data: { patronage: { ...patronage, earningMode: body.mode } as Prisma.InputJsonValue }
      });
  }

  @Post(':id/block')
  @ApiOperation({ summary: 'Block a user' })
  async blockUser(@Request() req, @Param('id') id: string) {
      // Logic for blocking would be here (e.g. adding to a Block list)
      return { success: true, message: `User ${id} blocked` };
  }

  @Post(':id/report')
  @ApiOperation({ summary: 'Report a user' })
  async reportUser(@Request() req, @Param('id') id: string, @Body() body: { reason: string }) {
      // Logic for reporting
      return { success: true, message: `User ${id} reported` };
  }

  @Get('sessions')
  @ApiOperation({ summary: 'Get active sessions' })
  async getSessions(@Request() req) {
    return this.usersService.getActiveSessions(req.user.userId);
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Revoke a session' })
  async revokeSession(@Request() req, @Param('id') sessionId: string) {
    return this.usersService.revokeSession(req.user.userId, sessionId);
  }

  @Post('setup-local-wallets')
  @ApiOperation({ summary: 'Initialize local currency containers for a region' })
  async setupLocalWallets(@Request() req, @Body() body: { currency: string, countryCode: string }) {
      return this.usersService.setupLocalWallets(req.user.userId, body.currency, body.countryCode);
  }

  @Post('security/check-fingerprint')
  async checkFingerprint(@Request() req, @Body() fp: any) {
      return this.usersService.checkDeviceFingerprint(req.user.userId, fp);
  }

  @Post('security/bind-anchor')
  async bindAnchor(@Request() req, @Body() fp: any) {
      return this.usersService.bindDeviceAnchor(req.user.userId, fp);
  }

  @Post('kyc/upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async uploadKyc(
      @Request() req,
      @Body() body: { type: string },
      @UploadedFile() file: any
  ) {
      if (!file) throw new BadRequestException('File is required');
      const key = await this.storageService.saveFile({ ...file, mimetype: file.mimetype });
      
      await this.prisma.kycDocument.create({
          data: {
              userId: req.user.userId,
              type: body.type || 'id_card',
              fileUrl: key,
              status: 'PENDING',
              uploadedAt: new Date()
          }
      });

      await this.complianceService.verifyDocument(req.user.userId, key, body.type || 'id_card');
      return { status: 'submitted', message: 'KYC under review' };
  }
}
