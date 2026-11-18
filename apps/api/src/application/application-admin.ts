import { Appointment } from '../domain/appointments/domain-appointment.js';

export const resources = ['clients', 'appointments', 'follow-ups', 'leads', 'lead-assessments', 'availability'] as const;
export type Resource = typeof resources[number];
export type Fields = Record<string, string | number | boolean | Date | null>;
export type RecordData = Record<string, unknown> & { id: number };

export class AdminConflict extends Error {}

export interface AdminService {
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

export interface AdminRepository extends Omit<AdminService, 'save'> {
  save(resource: Resource, actor: number, id: number | null, fields: Fields): Promise<{
    record: RecordData | null;
    previousStatus: unknown;
    confirmation: Parameters<SendAppointmentConfirmation>[0] | null;
  } | null>;
}

export function createAdminService(store: AdminRepository, sendConfirmation: SendAppointmentConfirmation): AdminService {
  return {
    list: (resource, actor, after) => store.list(resource, actor, after),
    find: (resource, actor, id) => store.find(resource, actor, id),
    remove: (resource, actor, id) => store.remove(resource, actor, id),

    // The store returns confirmation details only once the transaction commits.
    async save(resource, actor, id, fields) {
      const saved = await store.save(resource, actor, id, fields);
      if (!saved) return null;

      if (saved.confirmation && Appointment.wasJustConfirmed(saved.previousStatus, saved.record?.status)) {
        try {
          await sendConfirmation(saved.confirmation);
        } catch {
          console.error('[resend] Could not send appointment confirmation.');
        }
      }

      return saved.record;
    },
  };
}
