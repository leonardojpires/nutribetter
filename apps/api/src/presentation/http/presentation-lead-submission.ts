import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import { createSubmitQuestionnaire } from '../../application/application-lead-submission.js';
import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { GenerateReport, LeadSubmission, SaveLeadSubmission, SendReport } from '../../application/application-lead-submission.js';
import { HttpSession } from './presentation-session.js';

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

export class LeadController {
  private readonly drafts = new Map<string, Draft>();
  private reportsInProgress = 0;
  private readonly submitQuestionnaire: ReturnType<typeof createSubmitQuestionnaire>;

  constructor(
    save: SaveLeadSubmission,
    private readonly origin: TrustedOrigins,
    private readonly secret: string,
    private readonly generate: GenerateReport,
    sendReport: SendReport,
  ) {
    this.submitQuestionnaire = createSubmitQuestionnaire(save, sendReport);
  }

  // Require the configured web origin for questionnaire requests.
  readonly protect: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isTrustedOrigin(req.get('origin'), this.origin)) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    next();
  };

  readonly preview: RequestHandler = async (req, res) => {
    const answers = parseAnswers(object(req.body).answers);
    if (!answers) {
      res.status(400).json({ message: 'Revê as respostas ao questionário.' });
      return;
    }

    const userId = HttpSession.userId(req.get('cookie'), this.secret);
    // Clear expired drafts before applying the memory and concurrency limits.
    const now = Date.now();
    for (const [token, draft] of this.drafts) {
      if (!draft.saving && draft.expires <= now) this.drafts.delete(token);
    }

    if (this.reportsInProgress >= 5 || this.drafts.size + this.reportsInProgress >= 500) {
      res.status(429).json({ message: 'Há muitos pedidos. Tenta novamente daqui a pouco.' });
      return;
    }
    // Reserve capacity while the report generator runs.
    this.reportsInProgress++;
    try {
      const generatedReport = await this.generate(answers);
      const token = randomUUID();
      this.drafts.set(token, { answers, ...generatedReport, userId, expires: Date.now() + draftLifetime, saving: false });
      setTimeout(() => this.drafts.delete(token), draftLifetime).unref();
      res.json({ preview: generatedReport.preview, token });
    } catch {
      res.status(503).json({ message: 'Não foi possível gerar o relatório. Tenta novamente.' });
    } finally {
      this.reportsInProgress--;
    }
  };

  readonly submit: RequestHandler = async (req, res) => {
    const body = object(req.body);
    const name = field(body.name, 150);
    const email = field(body.email, 255).toLowerCase();
    const marketingConsent = body.marketingConsent ?? false;
    const token = field(body.token, 36);

    // A preview belongs to the session that created it and is single use.
    const draft = this.drafts.get(token);
    const userId = HttpSession.userId(req.get('cookie'), this.secret);
    if (!draft || draft.userId !== userId || draft.expires <= Date.now() || draft.saving) {
      res.status(410).json({ message: 'A prévia já não está disponível. Gera uma nova prévia.' });
      return;
    }
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof marketingConsent !== 'boolean') {
      res.status(400).json({ message: 'Revê o nome e o email.' });
      return;
    }

    // Block duplicate submissions until this attempt finishes.
    draft.saving = true;
    let outcome: Awaited<ReturnType<typeof this.submitQuestionnaire>>;
    try {
      outcome = await this.submitQuestionnaire({ name, email, marketingConsent, token, draft, userId });
    } catch (error) {
      console.error('[leads] Submission failed before email delivery.', {
        type: error instanceof Error ? error.name : typeof error,
      });
      res.status(500).json({ message: 'Não foi possível guardar o contacto e relatório. Tenta novamente.' });
      draft.saving = false;
      return;
    }

    this.drafts.delete(token);
    if (!outcome) {
      res.status(409).json({ message: 'Já respondeu ao questionário' });
      return;
    }

    res.status(201).json({ submitted: true, userId, emailAccepted: outcome.emailAccepted });
  };
}
