import type { TrustedOrigins } from '../presentation/http/presentation-cors.js';
import { Router } from 'express';
import type { GenerateReport, SaveLeadSubmission, SendReport } from '../application/application-lead-submission.js';
import { LeadController } from '../presentation/http/presentation-lead-submission.js';

export function createLeadRouter(save: SaveLeadSubmission, origin: TrustedOrigins, secret: string, generate: GenerateReport, sendReport: SendReport) {
  const router = Router();
  // Use the same draft store for preview and submission.
  const { protect, preview, submit } = new LeadController(save, origin, secret, generate, sendReport);
  router.post('/preview', protect, preview);
  router.post('/', protect, submit);
  return router;
}
