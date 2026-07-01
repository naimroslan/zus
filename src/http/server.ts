import express, { type Express } from 'express';
import { pinoHttp } from 'pino-http';
import { logger } from '../config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { menuRouter } from './routes/menu.js';
import { ordersRouter } from './routes/orders.js';

// Separate from the listener so tests could mount the app directly.
export function createApp(): Express {
  const app = express();

  app.use(pinoHttp({ logger }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(menuRouter);
  app.use(ordersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
