export interface LeadSubmission {
  name: string;
  email: string;
  marketingConsent: boolean;
  report: string;
  answers: Record<'goal' | 'routine' | 'meals' | 'breakfast', string>;
}

export type SaveLeadSubmission = (submission: LeadSubmission, userId: number | null) => Promise<boolean>;
export type SendReport = (input: { email: string; preview: string; details: string; token: string }) => Promise<boolean>;
