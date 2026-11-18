import { Router, type RequestHandler } from 'express';
import { resources, type AdminService } from '../application/application-admin.js';
import { AdminController } from '../presentation/http/presentation-admin.js';

export function createAdminRouter(repository: AdminService, authorize: RequestHandler) {
  const router = Router();
  // Apply authorization before registering resource routes.
  router.use(authorize);
  for (const resource of resources) {
    const handlers = new AdminController(repository, resource);
    router.get(`/${resource}`, handlers.list);
    router.get(`/${resource}/:id`, handlers.find);
    if (resource === 'clients') continue;
    if (resource !== 'lead-assessments') router.post(`/${resource}`, handlers.create);
    router.put(`/${resource}/:id`, handlers.update);
    router.delete(`/${resource}/:id`, handlers.remove);
  }
  router.use(AdminController.handleConflict);

  return router;
}
