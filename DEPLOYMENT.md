# Deploying Izon Hotspot (Netlify Frontend + Contabo Backend)

## 1. Deploy Backend (`server/`) on Contabo (`173.212.202.95`)

Your Nginx block proxies `/izon/` to `http://127.0.0.1:8020/`, so the backend is configured to run on port **8020**.

1. Copy the `server/` folder to your Contabo server (e.g. `/var/www/izonhotspot-server`).
2. Create `server/.env` on Contabo:
   ```env
   PORT=8020
   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=izon_music_db
   PGUSER=postgres
   PGPASSWORD=your_postgres_password
   ADMIN_EMAIL=admin@izonhotspot.com
   ADMIN_PASSWORD=your_secure_admin_password
   CORS_ORIGIN=https://izonhotspot.netlify.app
   ```
3. Install dependencies and start with PM2:
   ```bash
   cd /var/www/izonhotspot-server
   npm install --omit=dev
   pm2 start index.js --name izon-api
   pm2 save
   ```
4. In your Nginx `/izon/` location block, add `client_max_body_size 60M;` so audio uploads up to 50MB are allowed, then reload Nginx:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
5. Test the Contabo backend directly:
   ```bash
   curl http://173.212.202.95/izon/health
   ```
   Expected response: `{"ok":true,"db":"connected"}`

---

## 2. Connect Netlify Frontend (`https://izonhotspot.netlify.app/`)

- Both `netlify.toml` and `client/netlify.toml` are already configured to proxy `/api/*` and `/health` from `https://izonhotspot.netlify.app` directly to `http://173.212.202.95/izon/...` (this also avoids HTTPS -> HTTP mixed-content errors).
- **Important**: In Netlify -> **Environment variables**, make sure `VITE_API_URL` is **not** set to an `http://` URL (leave it unset so it uses the built-in `/api/*` Netlify proxy, or set it only if you add an HTTPS domain like `https://api.yourdomain.com/izon`).
- Redeploy Netlify after pushing the updated `netlify.toml`.
