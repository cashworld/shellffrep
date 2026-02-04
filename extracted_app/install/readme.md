# Shellff Installation Guide

## Prerequisites
- Node.js v18+
- Solana CLI (for local blockchain testing)
- PostgreSQL & Redis (for backend)

## Quick Start (Frontend)

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   Copy `.env.example` to `.env` and update:
   - `REACT_APP_API_URL`
   - `REACT_APP_SOLANA_RPC`

3. **Run Development Server**
   ```bash
   npm start
   ```

## Production Build

1. Build the PWA bundle:
   ```bash
   npm run build
   ```
2. Serve the `dist` folder using Nginx or S3/CloudFront.

## Backend & Blockchain
*Refer to the /backend and /contracts directories for their respective setup guides.*
