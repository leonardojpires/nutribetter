export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface Appointment {
  readonly id: number;
  readonly clientId: number;
  readonly nutritionistId: number;
  readonly scheduledAt: Date;
  readonly status: AppointmentStatus;
  readonly notes: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface AppointmentRepository {
  findById(id: number): Promise<Appointment | null>;
}
