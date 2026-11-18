import { Router } from 'express';
import type { ClientController } from '../presentation/http/presentation-client.js';

export function createClientRouter(controller: ClientController) {
  const router = Router();
  router.use(controller.authorize);
  router.get('/', controller.overview);
  router.post('/appointments/:id/cancel', controller.cancel);
  return router;
}
