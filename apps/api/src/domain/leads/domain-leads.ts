export type LeadStatus = 'NEW' | 'CONTACTED' | 'CONVERTED';

export interface Lead {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly status: LeadStatus;
  readonly marketingConsent: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface LeadRepository {
  findById(id: number): Promise<Lead | null>;
}
