
import { Controller, Post, Body, UseGuards, Request, HttpCode, HttpStatus, Param } from '@nestjs/common';
import { ComplianceService } from './compliance.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';

@ApiTags('Compliance')
@Controller('compliance')
export class ComplianceController {
  constructor(private readonly complianceService: ComplianceService) {}

  @Post('export')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Request a full data export (GDPR)' })
  async requestExport(@Request() req) {
    return this.complianceService.requestExport(req.user.userId, req.user.email);
  }

  @Post('delete-account')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Request permanent account deletion' })
  async requestDeletion(@Request() req) {
    return this.complianceService.requestDeletion(req.user.userId);
  }

  // Internal Callback from Python Microservice
  @Post('kyc/callback')
  @ApiOperation({ summary: 'Internal: Callback from AI Vision Engine' })
  @ApiBody({ schema: { type: 'object', properties: { userId: { type: 'string' }, passed: { type: 'boolean' }, score: { type: 'number' }, reason: { type: 'string' } } } })
  async kycCallback(@Body() body: { userId: string, passed: boolean, score: number, reason: string }) {
      // In production, verify a shared secret header here
      return this.complianceService.handleKycResult(body.userId, body);
  }
}
