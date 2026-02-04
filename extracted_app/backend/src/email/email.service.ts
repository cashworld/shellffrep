
import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly mailerService: MailerService) {}

  async sendOtp(email: string, otp: string) {
    try {
      await this.mailerService.sendMail({
        to: email,
        subject: 'Shellff Verification Code',
        template: './otp',
        context: {
          otp,
          year: new Date().getFullYear(),
        },
      });
      this.logger.log(`OTP sent to ${email}`);
    } catch (e) {
      this.logger.error(`Failed to send OTP to ${email}`, e);
      throw e;
    }
  }

  async sendPasswordReset(email: string, code: string) {
    try {
      await this.mailerService.sendMail({
        to: email,
        subject: 'Reset Your Password',
        template: './password-reset',
        context: {
          code,
          year: new Date().getFullYear(),
        },
      });
    } catch (e) {
      this.logger.error(`Failed to send reset code to ${email}`, e);
    }
  }
}
