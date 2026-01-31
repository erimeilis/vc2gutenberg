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
    console.log(`\n  VC2Gut API server running at http://localhost:${port}`);
    console.log(`  Open http://localhost:3000 for the UI\n`);
  });
}
