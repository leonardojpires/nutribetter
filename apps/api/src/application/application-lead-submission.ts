export interface LeadSubmission {
  name: string;
  email: string;
  marketingConsent: boolean;
  report: string;
  answers: Record<'goal' | 'routine' | 'meals' | 'breakfast', string>;
}

export type SaveLeadSubmission = (submission: LeadSubmission, userId: number | null) => Promise<boolean>;
export type SendReport = (input: { email: string; preview: string; details: string; token: string }) => Promise<boolean>;
export type GenerateReport = (answers: LeadSubmission['answers']) => Promise<{ preview: string; details: string }>;
