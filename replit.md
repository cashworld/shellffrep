# Shellff - Web3 Music Streaming Platform

## Overview

Shellff is a decentralized Web3 music streaming platform with Stream-to-Earn (S2E) mechanics, creator tools, and comprehensive admin controls. The platform enables creators to upload and monetize music, movies, and audiobooks while listeners earn cryptocurrency rewards through streaming. Built with Solana blockchain integration for wallet management and token transactions.

## Current Status (Feb 4, 2026)

**App is LIVE in PRODUCTION MODE** - Full backend API with PostgreSQL persistence:
- Frontend React app runs on port 5000 with Vite HMR
- Express backend with 50+ API endpoints and Prisma ORM
- PostgreSQL database with real data persistence
- Email service ready (needs RESEND_API_KEY for production emails)

### Demo Accounts
All accounts use password: `shellff123`
- alice@shellff.com (listener)
- admin@shellff.com (admin)
- creator@shellff.com (creator)
- artist1@shellff.com (creator - Cyberwave)
- adebayo@shellff.com (listener)
- manager@shellff.com (manager)
- shop1@shellff.com (shop - Vinyl Haven)

### Seeding Production Data
Two methods to seed demo users, content, and system config:

1. **Command Line (Development)**:
   ```bash
   npx tsx server/seed-all.ts
   ```

2. **API Endpoint (Production)**: Requires admin authentication
   - Login as admin@shellff.com, then call:
   ```bash
   POST /api/v1/admin/seed
   ```
   This seeds users, wallets, system config, albums, tracks, patronage listings, and segments.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Bundler**: Vite with hot module replacement
- **UI Components**: Custom component library with shadcn/ui integration (Radix UI primitives)
- **Styling**: Tailwind CSS with custom theme extending Shellff brand colors (purple #9B5DE5, teal #00F5D4)
- **State Management**: React Query (@tanstack/react-query) for server state, local React state for UI
- **Code Splitting**: Lazy-loaded views for performance optimization

### Backend Architecture (Dual Backend Setup)
1. **Main Express Server** (`server/`):
   - Express.js with TypeScript
   - Serves as the primary API gateway for the Replit environment
   - Uses Prisma ORM with PostgreSQL for data persistence (50+ tables)
   - JWT authentication with bcrypt password hashing
   - OTP/2FA support with email verification
   - Handles static file serving for production builds
   
   **API Endpoints implemented:**
   - Auth: register, login, logout, profile CRUD, OTP request/verify, password reset
   - Catalog: storefront, albums, tracks, search, taxonomy, artist profiles
   - Library: playlists CRUD, collection, likes, listening history
   - Social: feed, posts, reposts, quotes, replies, views, search, follow/unfollow
   - Wallet: balance, transactions, payout methods
   - Admin: config, users CRUD, revenue pools, content approval, ads, codes
   - Market: patronage listings, ventures, portfolio

2. **NestJS Backend** (`backend/`):
   - Full-featured NestJS application for the production Shellff platform
   - Prisma ORM with PostgreSQL
   - Bull queues with Redis for background job processing
   - JWT authentication with Passport.js
   - Modular architecture (Auth, Users, Catalog, Content, Wallet, Stream, Admin, etc.)
   - Rate limiting with @nestjs/throttler
   - CASL for role-based access control

### AI Service (`extracted_app/ai-service/`)
- **Framework**: FastAPI (Python)
- **Purpose**: Shellff Cortex - local AI assistant for music discovery
- **Components**: LLM integration (llama-cpp), Whisper for audio processing, FAISS for vector search
- **Authentication**: Admin secret validation for internal service calls

### Data Storage
- **Primary Database**: PostgreSQL with Drizzle ORM (main) / Prisma (NestJS backend)
- **Caching**: Redis with cache-manager-redis-store
- **File Storage**: AWS S3 for media files (audio, video, images)
- **Schema Location**: `shared/schema.ts` for Drizzle, `backend/prisma/schema.prisma` for Prisma

### Blockchain Integration
- **Network**: Solana
- **Libraries**: @solana/web3.js, @solana/spl-token, @coral-xyz/anchor
- **Features**: Wallet connections, token transfers, NFT minting capabilities

### Authentication & Authorization
- JWT-based authentication
- Passport.js strategies (local auth)
- Role-based access: listener, creator, admin, shop, manager
- CASL ability-based permissions

## External Dependencies

### Third-Party Services
- **AWS S3**: Media file storage with presigned URLs
- **AWS Secrets Manager**: Secure credential management
- **Google IMA SDK**: Video/audio advertisement integration
- **Google Publisher Tag (GPT)**: Display advertisements
- **Redis**: Caching and job queue backend
- **FFmpeg**: Audio/video processing (system dependency)

### Key NPM Packages
- **@tanstack/react-query**: Server state management
- **drizzle-orm / drizzle-kit**: Database ORM and migrations
- **@nestjs/bull**: Background job processing
- **@nestjs-modules/mailer**: Email notifications
- **recharts**: Analytics and data visualization
- **hls.js**: HTTP Live Streaming support for media playback
- **socket.io-client**: Real-time features (live events, notifications)

### Database Configuration
- PostgreSQL required (configured via DATABASE_URL environment variable)
- Redis required for NestJS backend queues and caching
- Run `npm run db:push` to sync Drizzle schema to database