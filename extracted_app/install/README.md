
# Shellff Deployment Guide

This guide covers deployment for **Shared Hosting (cPanel)** and **VPS (Ubuntu/Docker)**.

---

## 1. Shared Hosting (cPanel/Apache)

### Frontend (React)
1.  **Build the App**:
    Run `npm run build` on your local machine.
2.  **Upload**:
    Compress the contents of the `dist` folder. Upload and extract them to your `public_html` folder (or a subdirectory).
3.  **Routing**:
    Ensure the `.htaccess` file (included in `public/`) is present in the directory to handle page refreshes.

### Backend (NestJS)
*Note: Your shared host must support Node.js (via "Setup Node.js App" in cPanel).*

1.  **Upload**:
    Upload the `backend` folder to the root of your hosting (outside `public_html` is safer).
2.  **Install Dependencies**:
    Inside cPanel Node.js App, run `npm install`.
3.  **Environment**:
    Create a `.env` file in the backend folder with your database credentials.
    *   *Tip*: If you can't run Postgres on shared hosting, consider using a cloud database like Neon.tech or Supabase and paste the connection string.
4.  **Entry Point**:
    Set the application startup file to `dist/main.js`.

---

## 2. VPS (Ubuntu/Debian)

### Method A: Docker Compose (Recommended)
1.  **Clone & Configure**:
    Clone repo to VPS. Copy `.env.example` to `.env` in backend.
2.  **Run**:
    ```bash
    docker-compose up -d --build
    ```
    This launches Database, Redis, Backend, and Frontend containers automatically.

### Method B: Manual (PM2 + Nginx)
1.  **Backend**:
    ```bash
    cd backend
    npm install
    npm run build
    npx prisma generate
    npx prisma migrate deploy
    npm install pm2 -g
    pm2 start ../ecosystem.config.js
    ```
2.  **Frontend**:
    ```bash
    npm install
    npm run build
    # Serve 'dist' folder using Nginx
    ```

### Nginx Config Example (VPS)
```nginx
server {
    listen 80;
    server_name example.com;

    # Frontend
    location / {
        root /var/www/shellff/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API Proxy
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```
