import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { BookingRepository, BookingSlot } from '../../application/application-booking.js';
import { AvailabilityWindow } from '../../domain/availability/domain-availability-window.js';
import { AppointmentTime } from '../../domain/appointments/domain-appointment-time.js';
import { Appointment } from '../../domain/appointments/domain-appointment.js';

const { durationMinutes: slotMinutes, durationMs: slotMs } = AppointmentTime;

export function createBookingRepository(pool: Pool): BookingRepository {
  return {
    async listAvailable(from, to) {
      // Load windows that intersect the requested date range.
      const [availabilityWindows] = await pool.execute<(RowDataPacket & {
        nutritionistId: number; nutritionistName: string; startsAt: Date; endsAt: Date;
      })[]>(
        `SELECT w.nutritionist_id AS nutritionistId, u.name AS nutritionistName,
                w.starts_at AS startsAt, w.ends_at AS endsAt
         FROM availability_windows w JOIN users u ON u.id = w.nutritionist_id
         WHERE u.role = 'NUTRITIONIST' AND w.ends_at > ? AND w.starts_at < ?
         ORDER BY w.starts_at, u.name LIMIT 100`, [from, to],
      );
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
          const [overlappingAppointments] = await pool.execute<RowDataPacket[]>(
            `SELECT id FROM appointments
             WHERE nutritionist_id = ? AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
               AND scheduled_at < ? AND DATE_ADD(scheduled_at, INTERVAL ? MINUTE) > ? LIMIT 1`,
            [availabilityWindow.nutritionistId, endsAt, slotMinutes, startsAt],
          );

          if (overlappingAppointments.length || !AvailabilityWindow.create(startsAt, endsAt)) continue;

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

    async reserve({ nutritionistId, name, email, scheduledAt }) {
      const appointment = Appointment.create(scheduledAt);
      if (!appointment) return null;

      const connection = await pool.getConnection();
      try {
        await connection.query("SET SESSION time_zone = '+00:00'");
        await connection.beginTransaction();
        // Lock the nutritionist row to serialize changes to their schedule.
        const [nutritionists] = await connection.execute<RowDataPacket[]>(
          "SELECT id FROM users WHERE id = ? AND role = 'NUTRITIONIST' FOR UPDATE", [nutritionistId],
        );
        if (!nutritionists.length) {
          await connection.rollback();
          return null;
        }
        // Confirm the requested time still fits inside a valid availability window.
        const [matchingWindows] = await connection.execute<RowDataPacket[]>(
          `SELECT id FROM availability_windows
           WHERE nutritionist_id = ? AND starts_at <= ? AND ends_at >= DATE_ADD(?, INTERVAL ? MINUTE) LIMIT 1 FOR UPDATE`,
          [nutritionistId, scheduledAt, scheduledAt, slotMinutes],
        );
        const { endsAt } = appointment.time;
        if (!matchingWindows.length || !AvailabilityWindow.create(scheduledAt, endsAt)) {
          await connection.rollback();
          return null;
        }
        // Check for conflicts again while the schedule is locked.
        const [overlappingAppointments] = await connection.execute<RowDataPacket[]>(
          `SELECT id FROM appointments WHERE nutritionist_id = ?
           AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
           AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
           AND DATE_ADD(scheduled_at, INTERVAL ? MINUTE) > ? LIMIT 1 FOR UPDATE`,
          [nutritionistId, scheduledAt, slotMinutes, slotMinutes, scheduledAt],
        );
        if (overlappingAppointments.length) {
          await connection.rollback();
          return null;
        }
        // Reuse an existing client account or create a contact for the guest.
        const [matchingUsers] = await connection.execute<(RowDataPacket & { id: number; role: string })[]>(
          'SELECT id, role FROM users WHERE email = ? FOR UPDATE', [email],
        );
        if (matchingUsers[0] && matchingUsers[0].role !== 'CLIENT') {
          await connection.rollback();
          return null;
        }
        let clientId = matchingUsers[0]?.id;
        if (!clientId) {
          const [created] = await connection.execute<ResultSetHeader>(
            "INSERT INTO users (name, email, role) VALUES (?, ?, 'CLIENT')", [name, email],
          );
          clientId = created.insertId;
        }
        // Store the booking name and leave confirmation to the nutritionist.
        const [result] = await connection.execute<ResultSetHeader>(
          'INSERT INTO appointments (client_id, nutritionist_id, scheduled_at, booking_name, status) VALUES (?, ?, ?, ?, ?)',
          [clientId, nutritionistId, appointment.time.startsAt, name, appointment.status],
        );
        await connection.commit();
        return result.insertId;
      } catch (error) {
        await connection.rollback();
        const errorCode = error instanceof Error && 'code' in error ? error.code : undefined;
        if (errorCode === 'ER_DUP_ENTRY' || errorCode === 'ER_LOCK_DEADLOCK' || errorCode === 'ER_LOCK_WAIT_TIMEOUT') return null;
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}
