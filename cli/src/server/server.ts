/**
 * Express server setup and startup.
 */

import express from 'express';
import cors from 'cors';
import { createRoutes, type RouteContext } from './routes';

const DEFAULT_PORT = 3001;

export function createApp(ctx: RouteContext): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  const routes = createRoutes(ctx);
  app.use(routes);

  return app;
}

export function startServer(ctx: RouteContext, port: number = DEFAULT_PORT): void {
  const app = createApp(ctx);

  app.listen(port, () => {
    const uiPort = process.env.VITE_PORT || '3000';
    console.log(`\n  API server:  http://localhost:${port}`);
    console.log(`  ────────────────────────────────────`);
    console.log(`  ➜  Open UI:  http://localhost:${uiPort}`);
    console.log('');
  });
}
