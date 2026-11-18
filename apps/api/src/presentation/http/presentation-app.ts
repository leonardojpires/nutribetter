import express, { type ErrorRequestHandler, type Router } from 'express';
import helmet from 'helmet';
import { allowFrontendCors } from './presentation-cors.js';

export class HttpApplication {
  readonly app = express();

  constructor(auth?: Router, admin?: Router, leads?: Router, booking?: Router, client?: Router, accounts?: Router,
    allowedOrigins: readonly string[] = []) {
    // Apply the same HTTP defaults to all routes.
    const app = this.app;
    app.disable('x-powered-by');
    app.use(helmet());
    app.use('/api', allowFrontendCors(allowedOrigins));
    app.use(express.json({ limit: '32kb' }));
    // Mount the routers passed in by the server or a test.
    if (auth) app.use('/api/auth', auth);
    if (admin) app.use('/api/admin', admin);
    if (leads) app.use('/api/leads', leads);
    if (booking) app.use('/api/booking', booking);
    if (client) app.use('/api/client', client);
    if (accounts) app.use('/api/accounts', accounts);
    app.get('/api/health', (_request, response) => {
      response.status(200).json({ status: 'ok' });
    });
    // Return a safe response without exposing infrastructure errors.
    const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
      const status = error?.status === 400 || error?.status === 413 ? error.status : 500;
      console.error(error);
      response.status(status).json({ message: 'Não foi possível concluir o pedido.' });
    };
    app.use(handleError);
  }
}
