import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import helmet from 'helmet';
import * as compression from 'compression';
import * as cookieParser from 'cookie-parser';
import * as path from 'path';
import * as fs from 'fs';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  
  try {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);

    // Cloud Run/Docker gracefully shuts down containers with SIGTERM
    app.enableShutdownHooks();

    // Trust Proxy for Cloud Run/Load Balancers (Crucial for Rate Limiting & Secure Cookies)
    app.set('trust proxy', 1);

    // Security Headers (Helmet + CSP)
    app.use(helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Consider removing unsafe-eval in strict prod
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
          mediaSrc: ["'self'", 'https:', 'data:', 'blob:'],
          connectSrc: ["'self'", 'https:', 'wss:', 'http://localhost:*', 'ws://localhost:*'],
          fontSrc: ["'self'", 'data:', 'https:'],
          objectSrc: ["'none'"],
          // Upgrade HTTP to HTTPS in production
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hidePoweredBy: true,
      noSniff: true,
      frameguard: { action: 'deny' }, // Clickjacking protection
      xssFilter: true,
    }));

    app.use(compression());
    
    // Use a secret for signed cookies with validation
    const cookieSecret = process.env.COOKIE_SECRET;
    if (!cookieSecret && process.env.NODE_ENV === 'production') {
        logger.error('COOKIE_SECRET not set in production!');
        throw new Error('COOKIE_SECRET is required in production');
    }
    app.use(cookieParser(cookieSecret || 'dev-secret-change-me'));

    // Enable API Versioning (e.g. /api/v1/...)
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });

    app.setGlobalPrefix('api');
    
    // Strict CORS Configuration with improved origin validation
    const allowedOrigins = process.env.ALLOWED_ORIGINS 
        ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
        : (process.env.NODE_ENV === 'production' 
            ? ['https://shellff.com', 'https://www.shellff.com'] 
            : ['http://localhost:3000', 'http://127.0.0.1:3000']);

    const isProduction = process.env.NODE_ENV === 'production';

    app.enableCors({ 
        origin: (origin, callback) => {
            // In production, be strict about origins
            if (isProduction) {
                if (!origin) {
                    // Reject requests with no origin in production (except webhooks which use different auth)
                    logger.warn('CORS: Blocked request with no origin in production');
                    callback(new Error('Not allowed by CORS - missing origin'));
                    return;
                }
                
                if (allowedOrigins.includes(origin)) {
                    callback(null, true);
                } else {
                    logger.warn(`CORS: Blocked request from unauthorized origin: ${origin}`);
                    callback(new Error('Not allowed by CORS'));
                }
            } else {
                // In development, allow no-origin requests (for tools like Postman, curl)
                // and validate origins if present
                if (!origin || allowedOrigins.includes(origin)) {
                    callback(null, true);
                } else {
                    logger.warn(`CORS: Blocked request from origin: ${origin}`);
                    callback(new Error('Not allowed by CORS'));
                }
            }
        },
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS', 
        credentials: true,
        allowedHeaders: 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Admin-Secret, x-device-id',
        exposedHeaders: ['Set-Cookie', 'Content-Disposition'],
        maxAge: 86400, // Cache preflight response for 24h
    });
    
    app.useGlobalInterceptors(new LoggingInterceptor());

    // Ensure uploads directory exists
    // Fix: Type casting process to any to resolve TS errors with @types/node in some environments
    const uploadsPath = path.join((process as any).cwd(), 'uploads');
    if (!fs.existsSync(uploadsPath)) {
      fs.mkdirSync(uploadsPath, { recursive: true });
      logger.log(`Created uploads directory at ${uploadsPath}`);
    }
    
    // Only serve local uploads in development. Production should use S3/CDN.
    if (process.env.NODE_ENV !== 'production') {
        app.useStaticAssets(uploadsPath, { prefix: '/uploads/' });
    }

    app.useGlobalPipes(new ValidationPipe({ 
      whitelist: true, 
      transform: true,
      forbidNonWhitelisted: true,
      // Add detailed error messages for debugging
      disableErrorMessages: process.env.NODE_ENV === 'production',
    }));

    // Swagger - Disable in Production to reduce attack surface
    if (process.env.NODE_ENV !== 'production') {
      const config = new DocumentBuilder()
        .setTitle('Shellff API')
        .setDescription('Web3 Music Streaming API')
        .setVersion('1.0')
        .addBearerAuth()
        .build();
      const document = SwaggerModule.createDocument(app, config);
      SwaggerModule.setup('api/docs', app, document);
      logger.log('Swagger docs enabled at /api/docs');
    }

    const port = process.env.PORT || 3001;
    
    await app.listen(port, '0.0.0.0');
    
    logger.log(`Application is running on: ${await app.getUrl()}`);
    logger.log(`Listening on port: ${port}`);
    logger.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    logger.log(`Allowed CORS origins: ${allowedOrigins.join(', ')}`);
    
  } catch (error) {
    logger.error('Fatal error during application bootstrap:', error);
    (process as any).exit(1);
  }
}
bootstrap();