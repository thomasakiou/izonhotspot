# Deploying Izon Hotspot (Netlify Frontend + Contabo Backend)

The project is split into two independent folders:
- `server/` — Node.js + Express + PostgreSQL (`izon_music_db`) API & audio streaming backend (host on **Contabo**).
- `client/` — Vite + React + Tailwind frontend (host on **Netlify**).

---

## 1. Deploy Backend (`server/`) on Contabo

1. Copy the `server/` folder to your Contabo VPS (e.g. `/var/www/izonhotspot-server`).
2. Ensure PostgreSQL is running and database `izon_music_db` exists:
   ```bash
   sudo -u postgres psql -c "CREATE DATABASE izon_music_db;"
   ```
3. Create `server/.env` from `server/.env.example`:
   ```env
   PORT=5000
   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=izon_music_db
   PGUSER=postgres
   PGPASSWORD=your_postgres_password
   ADMIN_EMAIL=admin@izonhotspot.com
   ADMIN_PASSWORD=your_secure_admin_password
   CORS_ORIGIN=https://your-site.netlify.app
   ```
4. Install dependencies and start with PM2:
   ```bash
   cd /var/www/izonhotspot-server
   npm install --production
   npm install -g pm2
   pm2 start index.js --name izon-api
   pm2 save
   ```
5. Put Nginx + Certbot SSL in front of port `5000` (e.g. `https://api.yourdomain.com`) with `client_max_body_size 60M;` so 50MB audio uploads work.
6. Verify health: `curl https://api.yourdomain.com/health` should return `{"ok":true,"db":"connected"}`.

---

## 2. Deploy Frontend (`client/`) on Netlify

1. Connect your repository to Netlify (or drag-and-drop `client/dist` after building).
2. In **Netlify Site Settings -> Build & deploy**:
   - **Base directory**: `client`
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. In **Netlify -> Environment variables**, add:
   - `VITE_API_URL` = `https://api.yourdomain.com` (your Contabo backend URL, no trailing slash)
4. `client/netlify.toml` already includes the SPA redirect (`/* -> /index.html 200`) so `/izon-admin` and all routes work directly on Netlify.
5. After Netlify gives you your live URL (e.g. `https://izonhotspot.netlify.app`), set `CORS_ORIGIN=https://izonhotspot.netlify.app` in `server/.env` on Contabo and run `pm2 restart izon-api`.
