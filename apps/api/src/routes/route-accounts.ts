import { Router } from 'express';
import type { AccountController } from '../presentation/http/presentation-accounts.js';

export function createAccountRouter(controller: AccountController) {
  const router = Router();
  router.use(controller.authorize);

  for (const [path, role] of [['clients', 'CLIENT'], ['nutritionists', 'NUTRITIONIST']] as const) {
    router.get(`/${path}`, controller.list(role));
    router.get(`/${path}/:id`, controller.find(role));
    router.delete(`/${path}/:id`, controller.remove(role));
  }
  router.post('/nutritionists', controller.createNutritionist);
  return router;
}
