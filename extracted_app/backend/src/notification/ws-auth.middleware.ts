
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Socket } from 'socket.io';

export type AuthSocket = Socket & { userId: string };

export const WsAuthMiddleware = (
  jwtService: JwtService,
  configService: ConfigService
) => {
  return async (client: AuthSocket, next: (err?: any) => void) => {
    try {
      let token = client.handshake.auth?.token;

      // 1. Authorization Header
      if (!token && client.handshake.headers.authorization) {
        const parts = client.handshake.headers.authorization.split(' ');
        if (parts.length === 2 && parts[0] === 'Bearer') {
            token = parts[1];
        }
      }

      // 2. Cookie
      if (!token && client.handshake.headers.cookie) {
         const cookies = client.handshake.headers.cookie.split(';').reduce((acc, cookie) => {
             const [key, value] = cookie.trim().split('=');
             acc[key] = value;
             return acc;
         }, {} as Record<string, string>);
         token = cookies['access_token'];
      }

      if (!token) {
        return next(new Error('Unauthorized: No token provided'));
      }

      const payload = await jwtService.verifyAsync(token, {
          secret: configService.get<string>('JWT_SECRET')
      });
      
      if (!payload || !payload.sub) {
          return next(new Error('Unauthorized: Invalid token'));
      }

      client.userId = payload.sub;
      next();
    } catch (error) {
      next(new Error('Unauthorized: ' + (error.message || 'Verification failed')));
    }
  };
};
