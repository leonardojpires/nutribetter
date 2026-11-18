export interface FollowUp {
  readonly id: number;
  readonly appointmentId: number;
  readonly notes: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface FollowUpRepository {
  findById(id: number): Promise<FollowUp | null>;
}
