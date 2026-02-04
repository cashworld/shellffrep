
import { Controller, Get, Post, Body, UseGuards, Request, Param, Query } from '@nestjs/common';
import { AdsService } from './ads.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@ApiTags('Ads')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('ads')
export class AdsController {
  constructor(private readonly adsService: AdsService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get current advertiser business profile' })
  async getProfile(@Request() req) {
    return this.adsService.getProfile(req.user.userId);
  }

  @Post('profile')
  @ApiOperation({ summary: 'Onboard as a Shellff Business' })
  async onboard(@Request() req, @Body() body: any) {
    return this.adsService.createProfile(req.user.userId, body);
  }

  @Get('campaigns')
  @ApiOperation({ summary: 'Get all campaigns for this advertiser' })
  async getCampaigns(@Request() req) {
    return this.adsService.getCampaigns(req.user.userId);
  }

  @Post('campaigns')
  @ApiOperation({ summary: 'Launch a new hierarchy-based campaign' })
  async createCampaign(@Request() req, @Body() dto: any) {
    return this.adsService.createCampaign(req.user.userId, dto);
  }

  @Get('promoted-suggestion')
  @ApiOperation({ summary: 'Get a native promoted track suggestion for player injection' })
  async getPromotedSuggestion(
      @Request() req,
      @Query('category') category: string,
      @Query('genre') genre?: string
  ) {
      return this.adsService.getPromotedInjection(req.user.userId, category, genre);
  }

  @Get('decision')
  @ApiOperation({ summary: 'Get an ad decision (interruptive) based on context' })
  async getDecision(
      @Request() req,
      @Query('genre') genre?: string,
      @Query('location') location?: string,
      @Query('format') format?: string
  ) {
      return this.adsService.getAdDecision({ genre, location, format });
  }

  @Post('track/:id')
  @ApiOperation({ summary: 'Track ad impression/view/click' })
  async trackEvent(@Param('id') id: string, @Body() body: { type: 'IMPRESSION' | 'CLICK' | 'VIEW' | 'STREAM' }) {
      return this.adsService.trackEvent(id, body.type);
  }

  @Get('incubators')
  @ApiOperation({ summary: 'Get territory incubator status' })
  async getIncubators() {
      return this.adsService.getIncubators();
  }

  // --- Admin Governance ---
  @Get('admin/pending')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Get campaigns awaiting review' })
  async getPending() {
      return this.adsService.getPendingAdmin();
  }

  @Post('admin/review/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Approve or reject a campaign' })
  async review(@Param('id') id: string, @Body() body: { action: string, reason?: string }) {
      return this.adsService.processReview(id, body.action, body.reason);
  }
}
