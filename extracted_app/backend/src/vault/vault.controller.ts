
import { Controller, Post, Get, Body, UseGuards, Request, Param, Put } from '@nestjs/common';
import { VaultService } from './vault.service';
import { MintVaultDto, PurchaseVaultDto, UpdateVaultConfigDto } from './dto/vault.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

@ApiTags('Vault')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('vault')
export class VaultController {
  constructor(private readonly vaultService: VaultService) {}

  // --- Creator Endpoints ---
  @Post('mint')
  @Roles('creator')
  async mint(@Request() req, @Body() dto: MintVaultDto) {
    return this.vaultService.mintToVault(req.user.userId, dto);
  }

  @Post('recall/:id')
  @Roles('creator', 'admin')
  async recall(@Request() req, @Param('id') listingId: string) {
      return this.vaultService.recallListing(req.user.userId, listingId);
  }

  // --- Shop Endpoints ---
  @Get('marketplace')
  async getMarketplace(@Request() req) {
      const country = req.query.country; 
      return this.vaultService.getMarketplace(country as string);
  }

  @Post('purchase')
  @Roles('shop', 'admin') // Allow admin to test
  async purchase(@Request() req, @Body() dto: PurchaseVaultDto) {
      return this.vaultService.purchaseListing(req.user.userId, dto);
  }

  @Get('inventory')
  @Roles('shop', 'creator') 
  async getInventory(@Request() req) {
      return this.vaultService.getShopInventory(req.user.userId);
  }

  @Get('orders')
  async getOrders(@Request() req) {
      return this.vaultService.getShopOrders(req.user.userId);
  }

  // --- Admin Endpoints ---
  @Get('config')
  @Roles('admin')
  async getConfigs() {
      return this.vaultService.getAllConfigs();
  }

  @Put('config')
  @Roles('admin')
  async updateConfig(@Body() dto: UpdateVaultConfigDto) {
      return this.vaultService.updateConfig(dto);
  }

  @Get('batch/:batchId')
  @Roles('admin')
  @ApiOperation({ summary: 'Audit a specific batch' })
  async getBatch(@Param('batchId') batchId: string) {
      return this.vaultService.getBatchAudit(batchId);
  }

  @Post('batch/:batchId/invalidate')
  @Roles('admin')
  @ApiOperation({ summary: 'Invalidate codes in a batch' })
  @ApiBody({ schema: { type: 'object', properties: { start: { type: 'number' }, end: { type: 'number' } } } })
  async invalidateBatch(@Param('batchId') batchId: string, @Body() body: { start?: number, end?: number }) {
      return this.vaultService.invalidateCodes(batchId, body.start, body.end);
  }

  @Get('stats/commissions')
  @Roles('admin')
  @ApiOperation({ summary: 'Get aggregated commission revenue' })
  async getCommissionStats() {
      return this.vaultService.getCommissionStats();
  }
}
