import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApiApp } from './server/createApp';
import { ensurePublicCmsLoaded } from './server/store';

const PORT = Number(process.env.PORT || 4000);
const IS_PROD = process.env.NODE_ENV === 'production';
const BASE_DIR = import.meta.dirname;

async function startBackendPortalServer() {
  await ensurePublicCmsLoaded();

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  const uploadsDir = path.resolve(BASE_DIR, 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

  app.use(createApiApp());

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: BASE_DIR,
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET') return next();
      try {
        const indexPath = path.resolve(BASE_DIR, 'index.html');
        const raw = fs.readFileSync(indexPath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, raw);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(BASE_DIR, 'dist');
    const indexPath = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir, { index: false, maxAge: '7d' }));

    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      const cleanRel = req.path.replace(/^\/+|\/+$/g, '');
      const routeHtml = cleanRel ? path.resolve(distDir, cleanRel, 'index.html') : indexPath;
      const target =
        cleanRel && routeHtml.startsWith(distDir + path.sep) && fs.existsSync(routeHtml)
          ? routeHtml
          : indexPath;
      if (!fs.existsSync(target)) {
        res.status(500).send('CMS Backend build not found. Run npm run build first.');
        return;
      }
      res.sendFile(target);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`360 Management Standalone CMS Backend running on http://0.0.0.0:${PORT}`);
  });
}

startBackendPortalServer().catch((err) => {
  console.error('Failed to start 360 Management CMS Backend:', err);
  process.exit(1);
});
