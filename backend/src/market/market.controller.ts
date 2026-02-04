
import { Controller, Get, Post, Body, UseGuards, Request, Param, Put, Query } from '@nestjs/common';
import { MarketService } from './market.service';
import { VentureService } from './venture.service';
import { PatronageService } from './patronage.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ProposeVentureDto, AdminUpdateVentureDetailsDto, DistributeTreasuryDto } from './dto/market.dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Market')
@ApiBearerAuth()
@Controller('market')
@UseGuards(AuthGuard('jwt'))
export class MarketController {
  constructor(
      private readonly marketService: MarketService,
      private readonly ventureService: VentureService,
      private readonly patronageService: PatronageService
  ) {}

  // --- PATRONAGE ENDPOINTS ---
  @Post('patronage/listings')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async createListing(@Request() req, @Body() body: any) {
      return this.patronageService.createListing(req.user.userId, body);
  }

  @Get('patronage/listings')
  async getListings() {
      return this.patronageService.getListings();
  }

  @Post('patronage/purchase')
  async purchaseTier(@Request() req, @Body() body: { tierId: string, recurring: boolean }) {
      return this.patronageService.purchaseTier(req.user.userId, body.tierId, body.recurring);
  }

  @Post('patronage/settle/:id')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async settleListing(@Param('id') id: string, @Body() body: { split: { creator: number, platform: number } }) {
      return this.patronageService.settleListing(id, body.split);
  }
  // ---------------------------

  @Get('ventures')
  async getVentures() {
      return this.ventureService.getVentures();
  }

  @Get('ventures/my')
  @UseGuards(RolesGuard)
  @Roles('creator')
  async getMyVentures(@Request() req) {
      return this.ventureService.getMyVentures(req.user.userId);
  }

  @Get('ventures/managed')
  @ApiOperation({ summary: 'Get ventures where the user is an assigned manager' })
  async getManagedVentures(@Request() req) {
      return this.ventureService.getManagedVentures(req.user.userId);
  }
  
  @Get('ventures/:id/report')
  @ApiOperation({ summary: 'Get detailed venture financial report' })
  async getVentureReport(@Request() req, @Param('id') id: string) {
      // Access check logic inside service
      return this.ventureService.getVentureReport(req.user.userId, id, req.user.role);
  }

  @Post('ventures/propose')
  @UseGuards(RolesGuard)
  @Roles('creator')
  async proposeVenture(@Request() req, @Body() dto: ProposeVentureDto) {
      return this.ventureService.proposeVenture(req.user.userId, dto);
  }

  @Get('ventures/portfolio')
  async getPortfolio(@Request() req) {
      return this.ventureService.getPortfolio(req.user.userId);
  }

  @Post('ventures/purchase')
  @ApiOperation({ summary: 'Back a creative venture by purchasing nodes' })
  async purchaseKey(@Request() req, @Body() body: { ventureId: string, currency: string, fingerprint: string, quantity?: number }) {
      return this.ventureService.purchaseKey(req.user.userId, body.ventureId, body.currency, body.fingerprint, body.quantity || 1);
  }
  
  @Post('ventures/claim/:keyId')
  @ApiOperation({ summary: 'Claim pending dividend yield for a specific key' })
  async claimYield(@Request() req, @Param('keyId') keyId: string) {
      return this.ventureService.claimYield(req.user.userId, keyId);
  }

  @Post('ventures/claim-all')
  @ApiOperation({ summary: 'Claim all pending yields across portfolio' })
  async claimAll(@Request() req) {
      return this.ventureService.claimAll(req.user.userId);
  }

  @Post('admin/ventures/create')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async adminCreateVenture(@Body() dto: ProposeVentureDto & { creatorId: string }) {
      return this.ventureService.adminCreateVenture(dto);
  }

  @Post('admin/ventures/:id/treasury/distribute')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Sweep and distribute accumulated funds in a Legacy Venture Treasury' })
  async distributeTreasury(@Param('id') id: string, @Body() dto: DistributeTreasuryDto) {
      return this.ventureService.distributeTreasury(id, dto.currency);
  }

  @Put('admin/ventures/:id/link')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Link released content to venture for automated revenue' })
  async linkContent(@Param('id') id: string, @Body() body: { contentId: string, divertPercent: number }) {
      return this.ventureService.linkContentToVenture(id, body.contentId, body.divertPercent);
  }

  @Put('admin/ventures/:id/details')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async adminUpdateVentureDetails(@Param('id') id: string, @Body() dto: AdminUpdateVentureDetailsDto) {
      return this.ventureService.adminUpdateVentureDetails(id, dto);
  }

  @Post('admin/ventures/inject')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async injectYield(@Body() body: { ventureId: string, amount: number, source: string }) {
      return this.ventureService.injectYield(body.ventureId, body.amount, body.source);
  }
  
  @Post('manager/inject')
  @ApiOperation({ summary: 'Project Manager Revenue Injection (External Income)' })
  async managerInject(@Request() req, @Body() body: { 
      ventureId: string, 
      grossAmount: number, 
      currency: string,
      source: string, 
      description?: string, 
      proofUrl?: string 
  }) {
      return this.ventureService.injectExternalRevenue(
          req.user.userId, 
          body.ventureId, 
          body.grossAmount, 
          body.currency, 
          body.source, 
          body.description
      );
  }

  @Post('admin/ventures/manual-add')
  @UseGuards(RolesGuard)
  @Roles('admin')
  async manualAdd(@Body() body: { userId: string, ventureId: string }) {
      return this.ventureService.manualAddNode(body.userId, body.ventureId);
  }

  @Get('items')
  async getItems() { return this.marketService.getActiveItems(); }

  @Post('purchase')
  async purchaseItem(@Request() req, @Body() dto: any) { return this.marketService.purchaseItem(req.user.userId, dto); }

  @Get('inventory')
  async getInventory(@Request() req) { return this.marketService.getUserInventory(req.user.userId); }
}
