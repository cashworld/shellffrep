
import { Controller, Get, Put, Post, Delete, Body, Param, UseGuards, Request, Query, UsePipes, ValidationPipe, Res } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody, ApiQuery } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AntiFraudService } from '../stream/anti-fraud.service';
import { CreateMarketItemDto } from '../market/dto/market.dto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { 
    UpdateSystemConfigDto, 
    CreateTaxonomyDto, 
    UpdateTaxonomyStatusDto, 
    CreateManagerDto, 
    ResetPasswordDto, 
    UpdateUserStatusDto, 
    ResolveReportDto, 
    AdReviewDto, 
    AdjustRevenueDto, 
    AiSystemConfigDto,
    MassFreezeDto,
    SeizeAssetsDto
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('admin')
@Controller('admin')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
export class AdminController {
  constructor(
      private readonly adminService: AdminService,
      private readonly antiFraudService: AntiFraudService,
      private readonly prisma: PrismaService
  ) {}

  @Get('config')
  @ApiOperation({ summary: 'Get global system configuration' })
  async getConfig() { return this.adminService.getSystemConfig(); }

  @Put('config')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  @ApiOperation({ summary: 'Update global system configuration' })
  async updateConfig(@Body() dto: UpdateSystemConfigDto) { 
      return this.adminService.updateSystemConfig(dto); 
  }

  @Get('taxonomy')
  @ApiOperation({ summary: 'Get dynamic genre taxonomy' })
  async getTaxonomy() {
      return this.adminService.getTaxonomy();
  }

  @Post('taxonomy')
  @Throttle({ default: { limit: 50, ttl: 60000 } })
  @ApiOperation({ summary: 'Add a new genre node' })
  async addTaxonomy(@Body() dto: CreateTaxonomyDto) {
      return this.adminService.addTaxonomyNode({ ...dto, id: `tax-${Date.now()}`, isEnabled: true, isSystem: false });
  }

  @Put('taxonomy/:id')
  @ApiOperation({ summary: 'Update genre status' })
  async updateTaxonomy(@Param('id') id: string, @Body() dto: UpdateTaxonomyStatusDto) {
      return this.adminService.updateTaxonomyNode(id, dto.isEnabled);
  }

  @Delete('taxonomy/:id')
  @ApiOperation({ summary: 'Remove a custom genre' })
  async deleteTaxonomy(@Param('id') id: string) {
      return this.adminService.deleteTaxonomyNode(id);
  }

  @Get('users')
  @ApiOperation({ summary: 'Get paginated users with safe fields (PII Protection)' })
  async getUsers(
      @Query('page') page = 1, 
      @Query('limit') limit = 50, 
      @Query('search') search?: string
  ) { 
      const skip = (Math.max(1, page) - 1) * Number(limit);
      const take = Math.min(100, Number(limit));

      return this.prisma.user.findMany({ 
          where: search ? {
              OR: [
                  { email: { contains: search, mode: 'insensitive' } },
                  { name: { contains: search, mode: 'insensitive' } },
                  { id: { equals: search } }
              ]
          } : undefined,
          skip,
          take,
          select: { 
              id: true, 
              name: true, 
              email: true, 
              role: true, 
              avatar: true, 
              createdAt: true,
              isBanned: true,
              kycStatus: true,
              sci: true,
              homeCountry: true,
              deviceAnchor: true,
              virtualShc: true, 
              ghostIdentities: { select: { id: true, handle: true } }
          }
      }); 
  }

  @Post('users/create-manager')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @ApiOperation({ summary: 'Create a restricted Project Manager account' })
  async createManager(@Body() dto: CreateManagerDto) {
      return this.adminService.createManager(dto);
  }

  @Post('users/:id/reset-password')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Admin override for user password' })
  async resetPassword(@Param('id') id: string, @Body() dto: ResetPasswordDto) {
      return this.adminService.resetUserPassword(id, dto.newPassword);
  }

  @Put('users/:id/status')
  @ApiOperation({ summary: 'Ban or unban a user' })
  async updateUserStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto) {
      return this.adminService.updateUserStatus(id, dto.isBanned);
  }

  @Get('revenue/pools')
  async getPools() { return this.adminService.getRevenuePools(); }

  @Get('social/trends')
  @ApiOperation({ summary: 'Get aggregated social trends (hashtags & viral content)' })
  async getSocialTrends() {
      return this.adminService.getSocialTrends();
  }

  @Get('social/parties')
  @ApiOperation({ summary: 'Get active listening parties from Redis' })
  async getParties() {
      return this.adminService.getActiveParties();
  }

  @Post('social/parties/:id/terminate')
  @ApiOperation({ summary: 'Force close a party' })
  async terminateParty(@Param('id') id: string) {
      return this.adminService.terminateParty(id);
  }

  @Get('social/reports')
  async getReports() {
      return this.adminService.getReportedComments();
  }

  @Post('social/reports/:id/resolve')
  @ApiOperation({ summary: 'Resolve a moderation report' })
  async resolveReport(@Param('id') id: string, @Body() dto: ResolveReportDto) {
      return this.adminService.resolveReport(id, dto.action);
  }

  @Get('ads/pending')
  @ApiOperation({ summary: 'Get ad campaigns waiting for review' })
  async getPendingAds() {
      return this.prisma.campaign.findMany({ where: { status: 'PENDING' }, include: { advertiser: true, creatives: true } });
  }

  @Get('ads/active')
  @ApiOperation({ summary: 'Get active ad campaigns for performance monitoring' })
  async getActiveAds() {
      return this.prisma.campaign.findMany({ 
          where: { status: 'ACTIVE' }, 
          include: { advertiser: true, creatives: true },
          orderBy: { createdAt: 'desc' },
          take: 100
      });
  }

  @Post('ads/review')
  @ApiOperation({ summary: 'Approve or reject an ad campaign' })
  async reviewAd(@Body() dto: AdReviewDto) {
      return this.prisma.campaign.update({
          where: { id: dto.campaignId },
          data: { status: dto.status }
      });
  }

  @Get('market/revenue')
  @ApiOperation({ summary: 'Get marketplace revenue by region' })
  async getMarketRevenue() {
      return this.adminService.getMarketRevenue();
  }

  @Post('market/revenue/adjust')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Manually adjust revenue ledger' })
  async adjustMarketRevenue(@Request() req, @Body() dto: AdjustRevenueDto) {
      return this.prisma.revenueAuditLog.create({
          data: {
              adminId: req.user.userId,
              revenueType: 'market_revenue',
              oldValue: 0,
              newValue: new Prisma.Decimal(dto.amount || 0),
              action: `MARKET_${dto.action}_${dto.region}`,
              timestamp: new Date()
          }
      });
  }

  @Get('security/clusters')
  async getClusters() {
      return this.antiFraudService.getClusters();
  }
  
  @Post('security/clusters/mass-freeze')
  @ApiOperation({ summary: 'Freeze an entire hardware cluster' })
  async massFreeze(@Body() dto: MassFreezeDto) {
      return this.adminService.massFreezeCluster(dto.anchor, dto.reason);
  }
  
  @Post('users/seize-assets')
  @ApiOperation({ summary: 'Seize virtual assets from a user for fraud' })
  async seizeAssets(@Body() dto: SeizeAssetsDto) {
      return this.adminService.seizeVirtualAssets(dto.userId, dto.reason);
  }
  
  @Get('finance/airdrop-snapshot')
  @ApiOperation({ summary: 'Export eligible vSHC holders for Airdrop' })
  async downloadSnapshot(@Res() res: Response) {
      const csv = await this.adminService.generateAirdropSnapshot();
      res.set({
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="airdrop_snapshot_${Date.now()}.csv"`,
      });
      res.send(csv);
  }

  @Get('ai/config')
  async getAiConfig() { return this.adminService.getAiConfig(); }

  @Put('ai/config')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  async updateAiConfig(@Body() dto: AiSystemConfigDto) { 
      return this.adminService.updateAiConfig(dto); 
  }

  @Post('market/items')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async createMarketItem(@Body() dto: CreateMarketItemDto) {
      return this.adminService.createMarketItem(dto);
  }
}
