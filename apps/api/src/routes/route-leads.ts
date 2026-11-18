import { Router } from 'express';
import type { SaveLeadSubmission, SendReport } from '../application/application-lead-submission.js';
import { leadHandlers, type GenerateReport } from '../presentation/http/presentation-lead-submission.js';

export function createLeadRouter(save: SaveLeadSubmission, origin: string, secret: string, generate: GenerateReport, sendReport: SendReport) {
  const router = Router();
  const { protect, preview, submit } = leadHandlers(save, origin, secret, generate, sendReport);
  router.post('/preview', protect, preview);
  router.post('/', protect, submit);
  return router;
}
