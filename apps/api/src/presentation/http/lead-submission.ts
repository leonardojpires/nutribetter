import type { RequestHandler } from 'express';
import type { SaveLeadSubmission } from '../../application/lead-submission.js';
import { sessionUserId } from './session.js';

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function field(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : '';
}

export function submitLead(save: SaveLeadSubmission, origin: string, secret: string): RequestHandler {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('origin') !== origin) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    const body = object(req.body);
    const name = field(body.name, 150);
    const email = field(body.email, 255).toLowerCase();
    const marketingConsent = body.marketingConsent ?? false;
    const input = object(body.answers);
    const answers = {
      goal: field(input.goal, 150),
      routine: field(input.routine, 150),
      meals: field(input.meals, 150),
      breakfast: field(input.breakfast, 150),
    };

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof marketingConsent !== 'boolean' || Object.values(answers).some((answer) => !answer)) {
      res.status(400).json({ message: 'Revê o nome, o email e as respostas.' });
      return;
    }
    const userId = sessionUserId(req.get('cookie'), secret);
    if (!await save({ name, email, marketingConsent, answers }, userId)) {
      res.status(409).json({ message: 'Já respondeu ao questionário' });
      return;
    }
    res.status(201).json({ submitted: true, userId });
  };
}
