import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './server/app.ts';

const io = new SocketIOServer({
  cors: { origin: '*' },
});

const app = createApp(io);
const server = http.createServer(app);
io.attach(server);

// Socket.IO events for live storefront & admin order notifications
io.on('connection', (socket) => {
  socket.on('order:subscribe', (orderNumber: string) => {
    if (orderNumber) {
      socket.join(`order:${orderNumber}`);
    }
  });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`JUTT BROTHERS Luxury Textile platform running on http://localhost:${port}`);
  });
}

startServer();
