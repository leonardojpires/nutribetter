import express, { type ErrorRequestHandler, type Express, type Router } from 'express';
import helmet from 'helmet';

export function createApp(auth?: Router, admin?: Router, leads?: Router): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '32kb' }));
  if (auth) app.use('/api/auth', auth);
  if (admin) app.use('/api/admin', admin);
  if (leads) app.use('/api/leads', leads);
  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });
  const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
    const status = error?.status === 400 || error?.status === 413 ? error.status : 500;
    response.status(status).json({ message: 'Não foi possível concluir o pedido.' });
  };
  app.use(handleError);
  return app;
}
