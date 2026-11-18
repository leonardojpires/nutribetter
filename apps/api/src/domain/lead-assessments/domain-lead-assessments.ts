export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export interface LeadAssessment {
  readonly id: number;
  readonly leadId: number;
  readonly answers: Readonly<Record<string, JsonValue>>;
  readonly aiReport: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface LeadAssessmentRepository {
  findById(id: number): Promise<LeadAssessment | null>;
}
