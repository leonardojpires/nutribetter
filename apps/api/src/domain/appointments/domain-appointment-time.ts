import { fitsBusinessHours, localTime } from '../availability/domain-business-hours.js';

export class AppointmentTime {
  static readonly durationMinutes = 60;
  static readonly durationMs = AppointmentTime.durationMinutes * 60_000;

  private constructor(private readonly startMs: number) {}

  static create(startsAt: Date): AppointmentTime | null {
    const startMs = startsAt.getTime();
    if (!Number.isFinite(startMs) || startMs % 60_000 !== 0) return null;

    // Check the whole consultation in Lisbon time, including the lunch break.
    const { minutes } = localTime(startsAt);
    if (!fitsBusinessHours(minutes, minutes + AppointmentTime.durationMinutes)) return null;

    return new AppointmentTime(startMs);
  }

  // Return fresh dates so callers cannot change a validated appointment time.
  get startsAt(): Date {
    return new Date(this.startMs);
  }

  get endsAt(): Date {
    return new Date(this.startMs + AppointmentTime.durationMs);
  }
}
