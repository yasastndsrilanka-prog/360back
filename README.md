# 360 Management — Standalone CMS Backend Portal (`backend-cms`)

This folder is a **completely separated standalone CMS Backend Portal & Admin API** designed to deploy independently from the public website (`360management.lk`) — for example on `backend.360management.lk` — so zero admin UI, zero login routes, and zero admin APIs are ever bundled or exposed on the public frontend.

## Run Locally (Port 4000)

1. Install dependencies inside `backend-cms`:
   ```bash
   cd backend-cms
   npm install
   ```
2. Copy `.env.example` to `.env` and configure:
   - `PORT=4000`
   - `CMS_PUBLIC_SITE_URL=https://360management.lk` (or `http://localhost:3000` locally)
   - `CMS_ALLOWED_ORIGINS=https://360management.lk,http://localhost:3000`
   - `CMS_ADMIN_EMAIL` / `CMS_ADMIN_PASSWORD` (optional — or set interactively on first visit to `/login`)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=360`
3. Start dev server:
   ```bash
   npm run dev
   ```
4. Build & serve production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Connecting the Public Frontend (`360webfront`)

On the public frontend project:
- Set `CMS_BACKEND_URL=https://backend.360management.lk` (or `http://127.0.0.1:4000` locally), AND/OR
- Configure `SUPABASE_URL` and `SUPABASE_ANON_KEY` (read-only) so the public site syncs CMS changes automatically without hosting any admin interface.
