export interface LeadSubmission {
  name: string;
  email: string;
  marketingConsent: boolean;
  report: string;
  preview: string;
  answers: Record<'goal' | 'routine' | 'meals' | 'breakfast', string>;
}

export interface LeadSubmissionRepository {
  save(submission: LeadSubmission, userId: number | null): Promise<boolean>;
}

export type SaveLeadSubmission = LeadSubmissionRepository['save'];
export type SendReport = (input: { email: string; preview: string; details: string; token: string }) => Promise<boolean>;
export type GenerateReport = (answers: LeadSubmission['answers']) => Promise<{ preview: string; details: string }>;

export function createSubmitQuestionnaire(save: SaveLeadSubmission, sendReport: SendReport) {
  return async ({ name, email, marketingConsent, token, draft, userId }: {
    name: string;
    email: string;
    marketingConsent: boolean;
    token: string;
    draft: Awaited<ReturnType<GenerateReport>> & { answers: LeadSubmission['answers'] };
    userId: number | null;
  }) => {
    // Persist the lead and assessment before attempting delivery.
    const { answers, preview, details } = draft;
    const report = `${preview}\n\n${details}`;
    const saved = await save({ name, email, marketingConsent, answers, report, preview }, userId);
    if (!saved) return null;

    let emailAccepted = false;
    try {
      emailAccepted = await sendReport({ email, preview, details, token });
    } catch (error) {
      console.error('[resend] Unexpected failure while sending report email.', {
        type: error instanceof Error ? error.name : typeof error,
      });
    }

    if (!emailAccepted) console.warn('[leads] Report saved, but email was not accepted by Resend.');
    return { emailAccepted };
  };
}
