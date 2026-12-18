# L7 Lottery — GitHub, Supabase & Workers.dev Deployment Guide

## 1. Environment Variables (Required for Supabase Real-Time)
Set these in **AI Studio → Settings → Secrets** (or your host / Cloudflare Workers Secrets):

- `SUPABASE_URL` — Your Supabase Project URL (`https://xxxx.supabase.co`)
- `SUPABASE_ANON_KEY` — Your Supabase public Anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase **Service Role** key (server-side only, never exposed to users)
- `ADMIN_PASSCODE` — Your private Admin Panel password (optional during preview; leave blank to claim on first run)
- `SESSION_SECRET` — Optional random 32+ character string for session signing

## 2. Set Up Supabase Database
1. Open your Supabase project → **SQL Editor**.
2. Paste the contents of `supabase_schema.sql` and click **Run**.
3. As soon as the keys above are set and the server restarts, both the **Admin Panel (`/admin`)** and **User Panel** automatically sync through Supabase in real time.

## 3. Push to GitHub & Deploy to Workers.dev
1. Click the **GitHub** button in AI Studio to push this repo to your GitHub account.
2. In Cloudflare Dashboard → **Workers & Pages** → Connect your GitHub repository.
   - `wrangler.toml` automatically runs `npx vite build`, bundles `worker.ts` for `/api/*`, and serves `./dist`!
   - If your Worker name on Cloudflare is different from `bdt`, update `name = "..."` on line 1 of `wrangler.toml` to match.
3. Add these under your Worker **Settings → Variables & Secrets**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSCODE`
   - `SESSION_SECRET`
4. Run `supabase_schema.sql` once in Supabase SQL Editor — User Panel and Admin Panel (`/#/admin`) will sync in real time immediately!
