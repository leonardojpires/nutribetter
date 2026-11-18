import { AppointmentTime } from './domain-appointment-time.js';

type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED' | 'COMPLETED';

export class Appointment {
  private constructor(
    readonly time: AppointmentTime,
    readonly status: AppointmentStatus,
  ) {}

  static create(startsAt: Date, status: unknown = 'PENDING'): Appointment | null {
    if (!Appointment.isStatus(status)) return null;

    const time = AppointmentTime.create(startsAt);
    return time ? new Appointment(time, status) : null;
  }

  static isStatus(status: unknown): status is AppointmentStatus {
    return status === 'PENDING' || status === 'CONFIRMED' || status === 'CANCELLED' ||
      status === 'REJECTED' || status === 'COMPLETED';
  }

  // Notify on entry into the confirmed state, including creation as confirmed.
  static wasJustConfirmed(previousStatus: unknown, savedStatus: unknown): boolean {
    return savedStatus === 'CONFIRMED' && previousStatus !== 'CONFIRMED';
  }
}
