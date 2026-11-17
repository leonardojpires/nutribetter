import express, { type Express } from 'express';
import helmet from 'helmet';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });
  return app;
}
