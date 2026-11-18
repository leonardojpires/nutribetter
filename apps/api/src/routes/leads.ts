import { Router } from 'express';
import type { SaveLeadSubmission } from '../application/lead-submission.js';
import { submitLead } from '../presentation/http/lead-submission.js';

export function createLeadRouter(save: SaveLeadSubmission, origin: string, secret: string) {
  const router = Router();
  router.post('/', submitLead(save, origin, secret));
  return router;
}
