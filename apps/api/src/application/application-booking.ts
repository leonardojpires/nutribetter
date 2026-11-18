import { Appointment } from '../domain/appointments/domain-appointment.js';
import { AppointmentTime } from '../domain/appointments/domain-appointment-time.js';
import { AvailabilityWindow } from '../domain/availability/domain-availability-window.js';

export interface BookingSlot {
  nutritionistId: number;
  nutritionistName: string;
  startsAt: string;
  endsAt: string;
}

export interface BookingService {
  listAvailable(from: Date, to: Date): Promise<BookingSlot[]>;
  reserve(input: { nutritionistId: number; name: string; email: string; scheduledAt: Date }): Promise<number | null>;
}

export interface BookingWindow extends Omit<BookingSlot, 'startsAt' | 'endsAt'> {
  startsAt: Date;
  endsAt: Date;
}

export interface BookingRepository {
  listWindows(from: Date, to: Date): Promise<BookingWindow[]>;
  hasOverlap(nutritionistId: number, startsAt: Date, endsAt: Date): Promise<boolean>;
  reserve(input: { nutritionistId: number; name: string; email: string; appointment: Appointment }): Promise<number | null>;
}

export function createBookingService(store: BookingRepository): BookingService {
  return {
    // Build slots on the same grid as the original availability window.
    async listAvailable(from, to) {
      const availabilityWindows = await store.listWindows(from, to);
      const slotMs = AppointmentTime.durationMs;
      const slots: BookingSlot[] = [];

      for (const availabilityWindow of availabilityWindows) {
        const windowStart = new Date(availabilityWindow.startsAt).getTime();
        const windowEnd = new Date(availabilityWindow.endsAt).getTime();
        const rangeStart = Math.max(windowStart, from.getTime(), Date.now());
        const rangeEnd = Math.min(windowEnd, to.getTime());
        // Keep the slot grid aligned with the start of the original window.
        const firstSlotStart = windowStart + Math.ceil((rangeStart - windowStart) / slotMs) * slotMs;

        for (let start = firstSlotStart; start + slotMs <= rangeEnd; start += slotMs) {
          const appointmentTime = AppointmentTime.create(new Date(start));
          if (!appointmentTime) continue;

          const { startsAt, endsAt } = appointmentTime;

          // Reject a slot when it overlaps an existing appointment.
          const overlaps = await store.hasOverlap(availabilityWindow.nutritionistId, startsAt, endsAt);

          if (overlaps || !AvailabilityWindow.create(startsAt, endsAt)) continue;

          slots.push({
            nutritionistId: availabilityWindow.nutritionistId,
            nutritionistName: availabilityWindow.nutritionistName,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
          });
        }
      }

      return slots;
    },

    // Validate the time before attempting the transactional reservation.
    async reserve({ scheduledAt, ...contact }) {
      const appointment = Appointment.create(scheduledAt);
      return appointment ? store.reserve({ ...contact, appointment }) : null;
    },
  };
}
