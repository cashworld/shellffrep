import { Controller, Post, Get, Body, UseGuards, Request, Param, Res, StreamableFile, Put } from '@nestjs/common';
import { ContentService } from './content.service';
import { CreateAlbumDto, GenerateCodesDto } from './dto/create-content.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Content')
@Controller('content')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator') 
  @ApiBearerAuth()
  @Post('album')
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 uploads per hour
  @ApiOperation({ summary: 'Upload a new album or single' })
  async createAlbum(@Request() req, @Body() createAlbumDto: CreateAlbumDto) {
    return this.contentService.createAlbum(req.user.userId, createAlbumDto);
  }

  @Post('lyrics/callback')
  @ApiOperation({ summary: 'Internal: Callback from AI Service with lyrics' })
  async lyricsCallback(@Body() body: { trackId: string, lyrics: any[] }) {
      // Shared secret check in prod
      return this.contentService.saveLyrics(body.trackId, body.lyrics);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('admin', 'creator')
  @Put('lyrics/:id')
  @ApiOperation({ summary: 'Manually update or correct lyrics' })
  async updateLyrics(@Param('id') trackId: string, @Body() body: { lyrics: any[] }) {
      return this.contentService.updateLyrics(trackId, body.lyrics);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Put('album/:id/assets')
  @ApiOperation({ summary: 'Update album print assets for Vault' })
  @ApiBody({ schema: { type: 'object', properties: { front: { type: 'string' }, back: { type: 'string' } } } })
  async updateAssets(@Request() req, @Param('id') id: string, @Body() body: { front: string, back?: string }) {
      return this.contentService.updatePrintAssets(req.user.userId, id, body);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Post('link-track')
  @ApiOperation({ summary: 'Link an existing track to a new album' })
  @ApiBody({ schema: { type: 'object', properties: { trackId: { type: 'string' }, targetAlbumId: { type: 'string' } } } })
  async linkTrack(@Request() req, @Body() body: { trackId: string, targetAlbumId: string }) {
      return this.contentService.linkTrackToAlbum(req.user.userId, body.trackId, body.targetAlbumId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Get('my-releases')
  @ApiOperation({ summary: 'Get content created by the logged-in user' })
  async getMyReleases(@Request() req) {
    return this.contentService.getMyContent(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Get('stats/codes')
  @ApiOperation({ summary: 'Get code redemption statistics for creator' })
  async getCodeStats(@Request() req) {
      return this.contentService.getCodeStats(req.user.userId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Post('generate-codes')
  @Throttle({ default: { limit: 10, ttl: 3600000 } }) // 10 batch generations per hour (Resource Intensive)
  @ApiOperation({ summary: 'Generate physical distribution codes for an album' })
  async generateCodes(@Request() req, @Body() dto: GenerateCodesDto) {
      return this.contentService.generateCodes(req.user.userId, dto);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Get('batch-codes/:batchId')
  @ApiOperation({ summary: 'Get codes for a specific batch (For PDF Export)' })
  async getBatchCodes(@Request() req, @Param('batchId') batchId: string) {
      return this.contentService.getBatchCodes(req.user.userId, batchId);
  }

  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Post('validate-code')
  @Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 per minute (Prevent scanning/brute-force)
  @ApiOperation({ summary: 'Validate a code before redemption' })
  @ApiBody({ schema: { type: 'object', properties: { code: { type: 'string' } } } })
  async validateCode(@Request() req, @Body() body: { code: string }) {
      return this.contentService.validateCode(req.user.userId, body.code);
  }

  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Post('redeem')
  @Throttle({ default: { limit: 10, ttl: 3600000 } }) // 10 redemptions per hour (Prevent farming)
  @ApiOperation({ summary: 'Redeem an album access code' })
  @ApiBody({ schema: { type: 'object', properties: { code: { type: 'string' } } } })
  async redeemCode(@Request() req, @Body() body: { code: string }) {
      return this.contentService.redeemCode(req.user.userId, body.code);
  }

  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Post('purchase/:id')
  @Throttle({ default: { limit: 20, ttl: 3600000 } }) // 20 purchases per hour
  @ApiOperation({ summary: 'Purchase content using Purchases Wallet' })
  async purchaseContent(@Request() req, @Param('id') albumId: string) {
      return this.contentService.purchaseContent(req.user.userId, albumId);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('creator')
  @ApiBearerAuth()
  @Get('export-codes/:albumId')
  @ApiOperation({ summary: 'Export codes to CSV' })
  async exportCodes(@Request() req, @Param('albumId') albumId: string, @Res() res: Response) {
      const csvData = await this.contentService.exportCodes(req.user.userId, albumId);
      res.set({
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="codes-${albumId}.csv"`,
      });
      res.send(csvData);
  }
}