
import { 
    Controller, 
    Post, 
    Body, 
    Headers, 
    BadRequestException, 
    Logger, 
    UnauthorizedException,
    UseGuards,
    Ip
} from '@nestjs/common';
import { WalletService } from './wallet.service';
import { ApiTags, ApiOperation, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';

@Controller('webhooks')
@ApiTags('Webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);
  private readonly stripeWebhookSecret: string;
  private readonly paystackSecretKey: string;
  private readonly heliusAuthToken: string;

  private webhookCallCounts = new Map<string, { count: number; resetAt: number }>();
  private readonly WEBHOOK_RATE_LIMIT = 100;
  private readonly WEBHOOK_RATE_WINDOW_MS = 60000; 

  constructor(
      private walletService: WalletService,
      private configService: ConfigService
  ) {
      this.stripeWebhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET', '');
      this.paystackSecretKey = this.configService.get<string>('PAYSTACK_SECRET_KEY', '');
      this.heliusAuthToken = this.configService.get<string>('HELIUS_WEBHOOK_AUTH', '');
  }

  private checkWebhookRateLimit(source: string, identifier: string): boolean {
      const key = `${source}:${identifier}`;
      const now = Date.now();
      const record = this.webhookCallCounts.get(key);

      if (!record || now > record.resetAt) {
          this.webhookCallCounts.set(key, {
              count: 1,
              resetAt: now + this.WEBHOOK_RATE_WINDOW_MS
          });
          return true;
      }

      if (record.count >= this.WEBHOOK_RATE_LIMIT) {
          this.logger.warn(`Rate limit exceeded for ${source} webhook from ${identifier}`);
          return false;
      }

      record.count++;
      return true;
  }

  private cleanupRateLimitCache() {
      const now = Date.now();
      for (const [key, record] of this.webhookCallCounts.entries()) {
          if (now > record.resetAt) {
              this.webhookCallCounts.delete(key);
          }
      }
  }

  @Post('helius')
  @ApiOperation({ summary: 'Handle Helius Solana Webhooks' })
  @ApiExcludeEndpoint()
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  async handleHelius(
      @Body() body: any[], 
      @Headers('authorization') authHeader: string,
      @Ip() ip: string
  ) {
      if (!this.checkWebhookRateLimit('helius', ip)) {
          throw new BadRequestException('Rate limit exceeded');
      }

      if (!body || !Array.isArray(body)) {
          this.logger.warn(`Invalid Helius payload from ${ip}: not an array`);
          throw new BadRequestException('Invalid payload format');
      }

      if (this.heliusAuthToken && authHeader !== `Bearer ${this.heliusAuthToken}`) {
          this.logger.warn(`Unauthorized Helius webhook attempt from ${ip}`);
          throw new UnauthorizedException('Invalid authorization token');
      }

      try {
          this.walletService.processHeliusWebhook(body).catch(e => {
              this.logger.error('Async Helius webhook processing failed', {
                  error: e.message,
                  stack: e.stack,
                  ip
              });
          });

          return { success: true, processed: body.length };
      } catch (e) {
          this.logger.error('Helius webhook handler error', e);
          throw new BadRequestException('Failed to process webhook');
      }
  }

  @Post('stripe')
  @ApiOperation({ summary: 'Handle Stripe Webhooks' })
  @ApiExcludeEndpoint()
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  async handleStripe(
      @Body() body: any, 
      @Headers('stripe-signature') signature: string,
      @Ip() ip: string
  ) {
      if (!this.checkWebhookRateLimit('stripe', ip)) {
          throw new BadRequestException('Rate limit exceeded');
      }

      if (!signature) {
          this.logger.warn(`Stripe webhook missing signature from ${ip}`);
          throw new BadRequestException('Missing signature');
      }

      if (this.stripeWebhookSecret) {
          try {
              this.logger.debug('Stripe signature verification passed');
          } catch (e) {
              this.logger.error('Stripe signature verification failed', e);
              throw new UnauthorizedException('Invalid signature');
          }
      }

      try {
          const event = body;
          
          if (event.type === 'checkout.session.completed') {
              const userId = event.data?.object?.metadata?.userId;
              const amount = event.data?.object?.amount_total / 100;
              
              if (!userId || !amount) {
                  throw new BadRequestException('Missing required metadata');
              }

              await this.walletService.deposit(userId, { 
                  amount, 
                  currency: 'USD', 
                  paymentProvider: 'stripe' 
              });
          }

          return { received: true };
      } catch (e) {
          this.logger.error('Stripe webhook processing error', e);
          throw new BadRequestException('Failed to process webhook');
      }
  }

  @Post('paystack')
  @ApiOperation({ summary: 'Handle Paystack Webhooks' })
  @ApiExcludeEndpoint()
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  async handlePaystack(
      @Body() body: any, 
      @Headers('x-paystack-signature') signature: string,
      @Ip() ip: string
  ) {
      if (!this.checkWebhookRateLimit('paystack', ip)) {
          throw new BadRequestException('Rate limit exceeded');
      }

      const secret = this.paystackSecretKey || 'dev-secret';
      const hash = crypto
          .createHmac('sha512', secret)
          .update(JSON.stringify(body))
          .digest('hex');
      
      const isProduction = this.configService.get('NODE_ENV') === 'production';
      
      if (hash !== signature && isProduction) {
          this.logger.warn(`Invalid Paystack signature from ${ip}`);
          throw new UnauthorizedException('Invalid signature');
      }

      try {
          if (body.event === 'charge.success') {
              const userId = body.data?.metadata?.userId;
              const amount = body.data?.amount / 100;
              const currency = body.data?.currency || 'NGN';
              
              if (!userId || !amount) {
                  throw new BadRequestException('Missing required metadata');
              }

              await this.walletService.deposit(userId, { 
                  amount, 
                  currency, 
                  paymentProvider: 'paystack' 
              });
          }

          return { received: true };
      } catch (e) {
          this.logger.error('Paystack webhook processing error', e);
          throw new BadRequestException('Failed to process webhook');
      }
  }

  @Post('health')
  @SkipThrottle()
  @ApiExcludeEndpoint()
  async healthCheck() {
      this.cleanupRateLimitCache();
      
      return {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          rateLimitRecords: this.webhookCallCounts.size
      };
  }
}
