import { fitsBusinessHours, localTime } from './domain-business-hours.js';

export class AvailabilityWindow {
  private constructor(
    private readonly startMs: number,
    private readonly endMs: number,
  ) {}

  static create(startsAt: Date, endsAt: Date): AvailabilityWindow | null {
    const startMs = startsAt.getTime();
    const endMs = endsAt.getTime();

    // Availability must be a future interval with a valid start and end.
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs || startMs <= Date.now()) {
      return null;
    }

    const start = localTime(startsAt);
    const end = localTime(endsAt);
    if (start.date !== end.date || !fitsBusinessHours(start.minutes, end.minutes)) return null;

    // The calendar offers availability in half-hour increments.
    if (start.minutes % 30 !== 0 || end.minutes % 30 !== 0 || start.second !== 0 || end.second !== 0) {
      return null;
    }

    return new AvailabilityWindow(startMs, endMs);
  }

  get startsAt(): Date {
    return new Date(this.startMs);
  }

  get endsAt(): Date {
    return new Date(this.endMs);
  }
}
