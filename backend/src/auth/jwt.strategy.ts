
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          if (req && req.cookies) {
            const token = req.cookies['access_token'];
            return token || null;
          }
          return null;
        },
        ExtractJwt.fromAuthHeaderAsBearerToken(), // Fallback for testing/non-browser clients
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
      audience: 'shellff-api',
      issuer: 'shellff-auth',
    });
  }

  async validate(payload: any) {
    // payload includes { sub, email, role, sessionId }
    return { userId: payload.sub, email: payload.email, role: payload.role, sessionId: payload.sessionId };
  }
}
