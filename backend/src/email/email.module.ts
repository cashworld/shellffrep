import { Module } from '@nestjs/common';
import { MailerModule } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { EmailService } from './email.service';

@Module({
  imports: [
    MailerModule.forRootAsync({
      useFactory: async (config: ConfigService) => {
        const smtpHost = config.get('SMTP_HOST');
        
        // If no host is configured, use a mock JSON transport (logs to console)
        // instead of trying to connect to localhost:587 and crashing.
        const transport = smtpHost ? {
          host: smtpHost,
          port: config.get('SMTP_PORT', 587),
          secure: config.get('SMTP_SECURE') === 'true',
          auth: {
            user: config.get('SMTP_USER'),
            pass: config.get('SMTP_PASS'),
          },
        } : {
          jsonTransport: true
        };

        return {
          transport,
          defaults: {
            from: `"Shellff Team" <${config.get('SMTP_FROM', 'noreply@shellff.com')}>`,
          },
          template: {
            dir: join((process as any).cwd(), 'dist/email/templates'),
            adapter: new HandlebarsAdapter(),
            options: {
              strict: true,
            },
          },
          preview: !smtpHost, // Open preview in browser if using mock
        };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}