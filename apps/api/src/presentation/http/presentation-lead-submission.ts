import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { GenerateReport, LeadSubmission, SaveLeadSubmission, SendReport } from '../../application/application-lead-submission.js';
import { sessionUserId } from './presentation-session.js';

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function field(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : '';
}

// Accept only the choices offered by the questionnaire.
const options = {
  goal: ['Ter mais energia ao longo do dia', 'Organizar melhor as refeições', 'Sentir-me mais à vontade com as minhas escolhas', 'Criar hábitos mais consistentes'],
  routine: ['Encontrar tempo para cozinhar', 'Saber o que escolher quando como fora', 'Planear as refeições da semana', 'Manter uma rotina nos dias mais ocupados'],
  meals: ['Quase todos os dias', 'Três a quatro vezes', 'Uma a duas vezes', 'Raramente'],
  breakfast: ['Costumo tomar todos os dias', 'Depende do dia', 'Normalmente não tomo', 'Prefiro não responder'],
};

type Answers = LeadSubmission['answers'];
type Draft = Awaited<ReturnType<GenerateReport>> & {
  answers: Answers;
  userId: number | null;
  expires: number;
  saving: boolean;
};

const draftLifetime = 15 * 60_000;

// Normalize and validate answers before sending them to the report generator.
function parseAnswers(value: unknown): Answers | null {
  const submittedAnswers = object(value);
  const answers = {
    goal: field(submittedAnswers.goal, 150),
    routine: field(submittedAnswers.routine, 150),
    meals: field(submittedAnswers.meals, 150),
    breakfast: field(submittedAnswers.breakfast, 150),
  };

  const valid = Object.entries(answers).every(([key, answer]) => options[key as keyof Answers].includes(answer));
  return valid ? answers : null;
}

export function leadHandlers(save: SaveLeadSubmission, origin: string, secret: string, generate: GenerateReport, sendReport: SendReport) {
  // Keep previews in memory until they are submitted or expire.
  const drafts = new Map<string, Draft>();
  let reportsInProgress = 0;

  // Require the configured web origin for questionnaire requests.
  const protect: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.get('origin') !== origin) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    next();
  };

  const preview: RequestHandler = async (req, res) => {
    const answers = parseAnswers(object(req.body).answers);
    if (!answers) {
      res.status(400).json({ message: 'Revê as respostas ao questionário.' });
      return;
    }

    const userId = sessionUserId(req.get('cookie'), secret);
    // Clear expired drafts before applying the memory and concurrency limits.
    const now = Date.now();
    for (const [token, draft] of drafts) {
      if (!draft.saving && draft.expires <= now) drafts.delete(token);
    }

    if (reportsInProgress >= 5 || drafts.size + reportsInProgress >= 500) {
      res.status(429).json({ message: 'Há muitos pedidos. Tenta novamente daqui a pouco.' });
      return;
    }
    // Reserve capacity while the report generator runs.
    reportsInProgress++;
    try {
      const generatedReport = await generate(answers);
      const token = randomUUID();
      drafts.set(token, { answers, ...generatedReport, userId, expires: Date.now() + draftLifetime, saving: false });
      setTimeout(() => drafts.delete(token), draftLifetime).unref();
      res.json({ preview: generatedReport.preview, token });
    } catch {
      res.status(503).json({ message: 'Não foi possível gerar o relatório. Tenta novamente.' });
    } finally {
      reportsInProgress--;
    }
  };

  const submit: RequestHandler = async (req, res) => {
    const body = object(req.body);
    const name = field(body.name, 150);
    const email = field(body.email, 255).toLowerCase();
    const marketingConsent = body.marketingConsent ?? false;
    const token = field(body.token, 36);

    // A preview belongs to the session that created it and is single use.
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

    // Block duplicate submissions while the database write is running.
    draft.saving = true;
    let leadSaved: boolean;
    try {
      const report = `${draft.preview}\n\n${draft.details}`;
      leadSaved = await save({ name, email, marketingConsent, answers: draft.answers, report }, userId);
    } catch (error) {
      console.error('[leads] Submission failed before email delivery.', {
        type: error instanceof Error ? error.name : typeof error,
      });
      res.status(500).json({ message: 'Não foi possível guardar o contacto e relatório. Tenta novamente.' });
      draft.saving = false;
      return;
    }

    drafts.delete(token);
    if (!leadSaved) {
      res.status(409).json({ message: 'Já respondeu ao questionário' });
      return;
    }

    // Report email failure separately after the lead has been saved.
    let emailAccepted = false;
    try {
      emailAccepted = await sendReport({ email, preview: draft.preview, details: draft.details, token });
    } catch (error) {
      console.error('[resend] Unexpected failure while sending report email.', {
        type: error instanceof Error ? error.name : typeof error,
      });
    }

    if (!emailAccepted) console.warn('[leads] Report saved, but email was not accepted by Resend.');
    res.status(201).json({ submitted: true, userId, emailAccepted });
  };
  return { protect, preview, submit };
}
