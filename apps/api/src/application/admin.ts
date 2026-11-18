export const resources = ['clients', 'appointments', 'follow-ups', 'leads', 'lead-assessments', 'availability'] as const;
export type Resource = typeof resources[number];
export type Fields = Record<string, string | number | boolean | Date | null>;
export type RecordData = Record<string, unknown> & { id: number };

export class AdminConflict extends Error {}

export interface AdminRepository {
  list(resource: Resource, actor: number, after: number): Promise<RecordData[]>;
  find(resource: Resource, actor: number, id: number): Promise<RecordData | null>;
  save(resource: Resource, actor: number, id: number | null, fields: Fields): Promise<RecordData | null>;
  remove(resource: Resource, actor: number, id: number): Promise<boolean>;
}
export type SendAppointmentConfirmation = (details: {
  email: string;
  nutritionist: string;
  scheduledAt: Date;
}) => Promise<void>;
