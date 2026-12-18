import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import type { Server as SocketIOServer } from 'socket.io';
import { getDb } from './db.ts';
import { verifyCsrfMiddleware } from './auth.ts';
import { authRouter } from './routes/authRoutes.ts';
import { createStorefrontRouter } from './routes/storefrontRoutes.ts';
import { createAdminRouter } from './routes/adminRoutes.ts';

export function createNoopIo(): SocketIOServer {
  return {
    emit: () => false,
    to: () => ({ emit: () => false }),
    engine: { clientsCount: 0 },
  } as unknown as SocketIOServer;
}

export function createApp(io?: SocketIOServer) {
  const activeIo = io ?? createNoopIo();
  // Start connecting / migrating immediately; requests wait for it below.
  getDb().catch((err) => console.error('Database init failed:', err?.message || err));

  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '8mb' }));

  // Every API request waits until the database is connected and migrated.
  app.use('/api', (_req, res, next) => {
    getDb()
      .then(() => next())
      .catch((err) => {
        console.error('Database unavailable:', err);
        res.status(503).json({ error: err?.message || 'Database unavailable. Please try again shortly.' });
      });
  });

  app.get('/api/health', async (_req, res) => {
    const db = await getDb();
    res.json({ ok: true, brand: 'JUTT BROTHERS', database: db.kind });
  });

  // Uploaded images (product photos, banners) stored permanently in the database.
  app.get('/api/media/:id', async (req, res) => {
    try {
      const db = await getDb();
      const row = await db.get<{ mime: string; data: Uint8Array }>('SELECT mime, data FROM media WHERE id = ?', [
        Number(req.params.id),
      ]);
      if (!row) return res.status(404).send('Not found');
      res.setHeader('Content-Type', row.mime);
      // Media ids are never reused, so the file can be cached forever (browser + Vercel CDN).
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
      res.send(Buffer.from(row.data));
    } catch (err) {
      console.error('Media error:', err);
      res.status(500).send('Error');
    }
  });

  app.use('/api', verifyCsrfMiddleware);
  app.use('/api/auth', authRouter);
  app.use('/api/storefront', createStorefrontRouter(activeIo));
  app.use('/api/admin', createAdminRouter(activeIo));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API Error:', err);
    res.status(err?.status || 500).json({ error: err?.expose ? err.message : 'Internal server error' });
  });

  return app;
}
