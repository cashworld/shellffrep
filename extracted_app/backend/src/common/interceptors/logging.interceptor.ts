import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const { method, url, body } = req;
    const now = Date.now();

    // Sanitize sensitive fields before logging
    const sanitizedBody = this.sanitizeBody(body);
    
    // Log the incoming request with redacted body
    this.logger.log(`Incoming Request: ${method} ${url} ${Object.keys(sanitizedBody).length > 0 ? `- Body: ${JSON.stringify(sanitizedBody)}` : ''}`);

    return next
      .handle()
      .pipe(
        tap(() => {
            const res = context.switchToHttp().getResponse();
            const delay = Date.now() - now;
            this.logger.log(`Response: ${method} ${url} ${res.statusCode} - ${delay}ms`);
        }),
      );
  }

  private sanitizeBody(body: any): any {
    if (!body) return {};
    if (typeof body !== 'object' || body === null) return body;

    // Deep clone to avoid mutating the original request object
    const sanitized = JSON.parse(JSON.stringify(body));
    
    const sensitiveKeys = [
        'password', 
        'newPassword',
        'confirmPassword',
        'email', 
        'token', 
        'access_token', 
        'refresh_token', 
        'authorization', 
        'creditCard', 
        'cvv', 
        'secret', 
        'apiKey',
        'privateKey',
        'mnemonic'
    ];

    const redact = (obj: any) => {
        if (Array.isArray(obj)) {
            obj.forEach(item => {
                if (typeof item === 'object' && item !== null) redact(item);
            });
            return;
        }

        for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                if (sensitiveKeys.includes(key)) {
                    obj[key] = '[REDACTED]';
                } else if (typeof obj[key] === 'object' && obj[key] !== null) {
                    redact(obj[key]);
                }
            }
        }
    };

    redact(sanitized);
    return sanitized;
  }
}