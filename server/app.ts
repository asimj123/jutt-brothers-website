import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import type { Server as SocketIOServer } from 'socket.io';
import { initSchema, seedDatabase } from './db.ts';
import { verifyCsrfMiddleware } from './auth.ts';
import { authRouter } from './routes/authRoutes.ts';
import { createStorefrontRouter } from './routes/storefrontRoutes.ts';
import { createAdminRouter } from './routes/adminRoutes.ts';
import path from 'node:path';

let initialized = false;

export function ensureDatabaseReady() {
  if (initialized) return;
  initSchema();
  seedDatabase(false);
  initialized = true;
}

export function createNoopIo(): SocketIOServer {
  return {
    emit: () => false,
    to: () => ({ emit: () => false }),
    engine: { clientsCount: 0 },
  } as unknown as SocketIOServer;
}

export function createApp(io?: SocketIOServer) {
  ensureDatabaseReady();
  const activeIo = io ?? createNoopIo();

  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(cookieParser());
  app.use(express.json({ limit: '16mb' }));
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'public/uploads')));

  // CSRF double-submit token verification
  app.use('/api', verifyCsrfMiddleware);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      brand: 'JUTT BROTHERS',
      runtime: 'node-server',
    });
  });

  // Serve uploaded banner files
  app.use('/uploads/banners', express.static(path.resolve(process.cwd(), 'public/uploads')));

  // Mount API routers
  app.use('/api/auth', authRouter);
  app.use('/api/storefront', createStorefrontRouter(activeIo));
  app.use('/api/admin', createAdminRouter(activeIo));

  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ error: err?.message || 'Internal server error' });
  });

  return app;
}
