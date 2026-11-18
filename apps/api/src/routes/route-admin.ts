import { Router, type RequestHandler } from 'express';
import { resources, type AdminRepository } from '../application/application-admin.js';
import { adminHandlers } from '../presentation/http/presentation-admin.js';

export function createAdminRouter(repository: AdminRepository, authorize: RequestHandler) {
  const router = Router();
  router.use(authorize);
  for (const resource of resources) {
    const handlers = adminHandlers(repository, resource);
    router.get(`/${resource}`, handlers.list);
    router.get(`/${resource}/:id`, handlers.find);
    router.post(`/${resource}`, handlers.create);
    router.put(`/${resource}/:id`, handlers.update);
    router.delete(`/${resource}/:id`, handlers.remove);
  }
  return router;
}
