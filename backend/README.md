
# Shellff Backend API

NestJS application providing the core logic for the Shellff Web3 Music Streaming platform.

## Prerequisites

- Node.js v18+
- PostgreSQL
- Redis
- FFmpeg (installed on system path)

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Environment Setup:
   Copy `.env.example` to `.env` and fill in your credentials.
   ```bash
   cp .env.example .env
   ```

3. Database Setup:
   Ensure PostgreSQL is running, then generate the Prisma client and push the schema.
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. Seeding:
   Populate the database with the default Admin account and System Config.
   ```bash
   npm run prisma:seed
   ```

## Running the App

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

## Workers & Queues

Ensure Redis is running. The app processes audio transcoding and notifications in background queues.
