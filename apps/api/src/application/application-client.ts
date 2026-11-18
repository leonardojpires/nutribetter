export interface ClientAppointment {
  id: number;
  scheduledAt: Date;
  nutritionistName: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED' | 'COMPLETED';
  rejectionReason: string | null;
}

export interface ClientRepository {
  overview(userId: number): Promise<{
    upcoming: ClientAppointment | null;
    history: ClientAppointment[];
    preview: string | null;
  }>;
  cancel(userId: number, appointmentId: number): Promise<boolean>;
}
