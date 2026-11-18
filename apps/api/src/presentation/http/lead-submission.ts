import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { LeadSubmission, SaveLeadSubmission } from '../../application/lead-submission.js';
import { sessionUserId } from './session.js';

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function field(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : '';
}

const options = {
  goal: ['Ter mais energia ao longo do dia', 'Organizar melhor as refeições', 'Sentir-me mais à vontade com as minhas escolhas', 'Criar hábitos mais consistentes'],
  routine: ['Encontrar tempo para cozinhar', 'Saber o que escolher quando como fora', 'Planear as refeições da semana', 'Manter uma rotina nos dias mais ocupados'],
  meals: ['Quase todos os dias', 'Três a quatro vezes', 'Uma a duas vezes', 'Raramente'],
  breakfast: ['Costumo tomar todos os dias', 'Depende do dia', 'Normalmente não tomo', 'Prefiro não responder'],
};

type Answers = LeadSubmission['answers'];
export type GenerateReport = (answers: Answers) => Promise<{ preview: string; details: string }>;

export function leadHandlers(save: SaveLeadSubmission, origin: string, secret: string, generate: GenerateReport) {
  const drafts = new Map<string, { answers: Answers; report: string; userId: number | null; expires: number; saving: boolean }>();
  let generating = 0;

  const protect: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('origin') !== origin) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    next();
  };

  const preview: RequestHandler = async (req, res) => {
    const input = object(object(req.body).answers);
    const answers = {
      goal: field(input.goal, 150),
      routine: field(input.routine, 150),
      meals: field(input.meals, 150),
      breakfast: field(input.breakfast, 150),
    };

    if (Object.entries(options).some(([key, choices]) => !choices.includes(answers[key as keyof Answers]))) {
      res.status(400).json({ message: 'Revê as respostas ao questionário.' });
      return;
    }
    const userId = sessionUserId(req.get('cookie'), secret);
    for (const [token, draft] of drafts) {
      if (!draft.saving && draft.expires <= Date.now()) drafts.delete(token);
    }
    if (generating >= 5 || drafts.size + generating >= 500) {
      res.status(429).json({ message: 'Há muitos pedidos. Tenta novamente daqui a pouco.' });
      return;
    }
    generating++;
    try {
      const result = await generate(answers);
      const token = randomUUID();
      drafts.set(token, { answers, report: `${result.preview}\n\n${result.details}`, userId, expires: Date.now() + 15 * 60_000, saving: false });
      setTimeout(() => drafts.delete(token), 15 * 60_000).unref();
      res.json({ preview: result.preview, token });
    } catch {
      res.status(503).json({ message: 'Não foi possível gerar o relatório. Tenta novamente.' });
    } finally {
      generating--;
    }
  };

  const submit: RequestHandler = async (req, res) => {
    const body = object(req.body);
    const name = field(body.name, 150);
    const email = field(body.email, 255).toLowerCase();
    const marketingConsent = body.marketingConsent ?? false;
    const token = field(body.token, 36);
    const draft = drafts.get(token);
    const userId = sessionUserId(req.get('cookie'), secret);
    if (!draft || draft.userId !== userId || draft.expires <= Date.now() || draft.saving) {
      res.status(410).json({ message: 'A prévia já não está disponível. Gera uma nova prévia.' });
      return;
    }
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof marketingConsent !== 'boolean') {
      res.status(400).json({ message: 'Revê o nome e o email.' });
      return;
    }
    draft.saving = true;
    try {
      const saved = await save({ name, email, marketingConsent, answers: draft.answers, report: draft.report }, userId);
      drafts.delete(token);
      if (!saved) {
        res.status(409).json({ message: 'Já respondeu ao questionário' });
        return;
      }
      res.status(201).json({ submitted: true, userId });
    } finally {
      draft.saving = false;
    }
  };
  return { protect, preview, submit };
}
