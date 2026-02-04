
import { Controller, Get, Post, Body, UseGuards, Request, Param, Delete, NotFoundException, ForbiddenException, UsePipes, ValidationPipe } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { DepositDto, WithdrawDto, RedeemVoucherDto, CreatePayoutMethodDto, SendTipDto, TransferToTicketsDto, LinkWalletDto, ClaimShcDto } from './dto/wallet.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Wallet')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('wallet')
export class WalletController {
  constructor(
      private readonly walletService: WalletService
  ) {}

  @Post('deposit-address')
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 per hour max
  @ApiOperation({ summary: 'Generate a secure, ephemeral deposit address (HD Wallet)' })
  async generateAddress(@Request() req) {
      return this.walletService.generateDepositAddress(req.user.userId);
  }

  @Post('tip')
  @Throttle({ default: { limit: 15, ttl: 3600000 } })
  async tipUser(@Request() req, @Body() dto: SendTipDto) {
      return this.walletService.tipUser(req.user.userId, dto);
  }

  @Post('ticket/transfer')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async transferToTickets(@Request() req, @Body() body: TransferToTicketsDto) {
      return this.walletService.transferToTickets(req.user.userId, body.amount, body.currency);
  }

  @Get('balance')
  async getBalance(@Request() req) {
    return this.walletService.getBalance(req.user.userId);
  }

  @Post('link')
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  async linkWallet(@Request() req, @Body() body: LinkWalletDto) {
      return this.walletService.linkExternalWallet(req.user.userId, body.publicKey, body.signature, body.message);
  }

  @Post('deposit')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  async deposit(@Request() req, @Body() dto: DepositDto) {
    return this.walletService.deposit(req.user.userId, dto);
  }

  @Post('withdraw')
  @Throttle({ default: { limit: 5, ttl: 86400000 } })
  async withdraw(@Request() req, @Body() dto: WithdrawDto) {
    return this.walletService.withdraw(req.user.userId, dto);
  }

  @Post('claim-shc')
  @Throttle({ default: { limit: 3, ttl: 86400000 } })
  async claimShc(@Request() req, @Body() body: ClaimShcDto) {
      return this.walletService.claimShc(req.user.userId, body.amount);
  }

  @Post('redeem')
  @Throttle({ default: { limit: 10, ttl: 3600000 } })
  async redeemVoucher(@Request() req, @Body() dto: RedeemVoucherDto) {
    return this.walletService.redeemVoucher(req.user.userId, dto);
  }
  
  @Post('spend-virtual')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Spend virtual SHC for platform perks' })
  async spendVirtual(@Request() req, @Body() body: { actionId: string }) {
      return this.walletService.spendVirtualShc(req.user.userId, body.actionId);
  }

  @Get('transactions')
  async getTransactions(@Request() req) {
    return this.walletService.getTransactions(req.user.userId);
  }

  @Get('payout-methods')
  async getPayoutMethods(@Request() req) {
      return this.walletService.getPayoutMethods(req.user.userId);
  }

  @Post('payout-methods')
  async addPayoutMethod(@Request() req, @Body() dto: CreatePayoutMethodDto) {
      return this.walletService.addPayoutMethod(req.user.userId, dto);
  }

  @Delete('payout-methods/:id')
  async deletePayoutMethod(@Request() req, @Param('id') id: string) {
      return this.walletService.deletePayoutMethod(req.user.userId, id);
  }
}
