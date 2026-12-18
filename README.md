<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/64c671bf-fac5-4193-a24c-0cce8340d794

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Database & deployment

All store data — orders, products, banners, settings, reviews and uploaded images — is
stored in a database, so it survives restarts and redeploys.

- **Locally** it uses a SQLite file at `data/jb_store.sqlite` (created and seeded on first start).
- **On Vercel** set `DATABASE_URL` to a Postgres connection string (Supabase, Neon or Vercel
  Postgres). The tables are created and seeded automatically on the first request. Without it the
  API returns an error instead of silently losing data.

Optional: set `JWT_SECRET` to a long random string. If it is not set, a secret is generated once and
stored in the database.

Run the tests with `npm test`, type-check with `npm run lint`, build with `npm run build`.
