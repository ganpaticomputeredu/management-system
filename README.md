# GCE Office – Ganpati Computer Education

Student, course and fee management for Ganpati Computer Education Center, Beawar.
React + Vite frontend, Vercel serverless API, Neon (Postgres) database.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173  — login: admin / admin
```

Without a `DATABASE_URL`, local development uses an embedded Postgres (PGlite) stored in `.pglite/`,
so nothing else is needed. To use Neon locally instead, put `DATABASE_URL=...` in `.env.local` (git-ignored).

## Production setup (Vercel)

1. **Database:** Vercel project → **Storage** → **Create Database** → **Neon** → connect it to this project.
   This adds `DATABASE_URL` automatically. Tables are created on the first request.
2. **Login:** Vercel project → **Settings → Environment Variables** (Production):
   - `ADMIN_PASSWORD` – the office password
   - optional: `SESSION_SECRET` – long random string (otherwise derived from `DATABASE_URL`)
   - optional: `ADMIN_USERNAME` (default `admin`), `ADMIN_NAME` (default `Shailendra Gupta`)
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables take effect.

Never commit connection strings or passwords — this repository is public.

## Structure
- `api/*.js` – Vercel functions: `session` (login), `data`, `students`, `payments`, `courses`, `institute`, `import`.
- `server/` – database access and schema (`db.js`), validation, business rules (`store.js`), auth cookies (`auth.js`).
- `shared/defaults.js` – default course list and institute details used to fill a new database.
- `src/store/DataContext.jsx` – the app's data layer (calls the API).
- `src/lib/fees.js` – fee engine: payments are applied to installments oldest-first, so part payments work automatically.

## Database tables
`institute` (one row, JSON), `courses`, `students` (installment plan as JSONB), `payments`
(cascade-deleted with the student). Student IDs (`GCE1001…`) and receipt numbers come from Postgres sequences.
