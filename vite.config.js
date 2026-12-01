import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Local development API.
 * Runs the same /api/*.js handlers that Vercel runs in production.
 * - With DATABASE_URL in .env.local → talks to Neon.
 * - Without it → uses PGlite (Postgres compiled to WebAssembly) stored in .pglite/,
 *   so the app works offline with zero setup.
 */
function devApi() {
  return {
    name: 'gce-dev-api',
    apply: 'serve',
    async configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) process.env[k] ??= v;
      // Dev-only fallbacks so the login works out of the box locally (never used on Vercel)
      process.env.ADMIN_PASSWORD ||= 'admin';
      process.env.SESSION_SECRET ||= 'local-development-secret-not-for-production';

      if (!process.env.DATABASE_URL) {
        const { PGlite } = await import('@electric-sql/pglite');
        const db = new PGlite(process.env.PGLITE_DIR || './.pglite');
        globalThis.__gceQuery = async (text, params) => (await db.query(text, params)).rows;
        server.config.logger.info('  ➜  API: using local PGlite database (.pglite/)');
      } else {
        server.config.logger.info('  ➜  API: using DATABASE_URL');
      }

      server.middlewares.use(async (req, res, next) => {
        const m = req.url.match(/^\/api\/([a-z-]+)(?:\?|$)/);
        if (!m) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.js`);
          await mod.default(req, res);
        } catch (e) {
          if (e.code === 'ERR_LOAD_URL' || /Failed to load url/.test(e.message)) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ error: 'Not found' }));
          }
          next(e);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
});
