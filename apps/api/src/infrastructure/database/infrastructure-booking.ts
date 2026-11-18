import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { BookingRepository, BookingSlot } from '../../application/application-booking.js';
import { isAvailabilityWindowAllowed } from '../../domain/availability/domain-business-hours.js';

const slotMinutes = 60;

export function createBookingRepository(pool: Pool): BookingRepository {
  return {
    async listAvailable(from, to) {
      const [rows] = await pool.execute<(RowDataPacket & {
        nutritionistId: number; nutritionistName: string; startsAt: Date; endsAt: Date;
      })[]>(
        `SELECT w.nutritionist_id AS nutritionistId, u.name AS nutritionistName,
                w.starts_at AS startsAt, w.ends_at AS endsAt
         FROM availability_windows w JOIN users u ON u.id = w.nutritionist_id
         WHERE u.role = 'NUTRITIONIST' AND w.ends_at > ? AND w.starts_at < ?
         ORDER BY w.starts_at, u.name LIMIT 100`, [from, to],
      );
      const slots: BookingSlot[] = [];
      for (const row of rows) {
        const windowStart = new Date(row.startsAt).getTime();
        const windowEnd = new Date(row.endsAt).getTime();
        const rangeStart = Math.max(windowStart, from.getTime(), Date.now());
        const rangeEnd = Math.min(windowEnd, to.getTime());
        const first = windowStart + Math.ceil((rangeStart - windowStart) / (slotMinutes * 60_000)) * slotMinutes * 60_000;
        for (let start = first; start + slotMinutes * 60_000 <= rangeEnd; start += slotMinutes * 60_000) {
          const end = start + slotMinutes * 60_000;
          const [taken] = await pool.execute<RowDataPacket[]>(
            `SELECT id FROM appointments
             WHERE nutritionist_id = ? AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
               AND scheduled_at < ? AND DATE_ADD(scheduled_at, INTERVAL ? MINUTE) > ? LIMIT 1`,
            [row.nutritionistId, new Date(end), slotMinutes, new Date(start)],
          );
          if (!taken.length && isAvailabilityWindowAllowed(new Date(start), new Date(end))) {
            slots.push({ nutritionistId: row.nutritionistId, nutritionistName: row.nutritionistName,
              startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() });
          }
        }
      }
      return slots;
    },

    async reserve({ nutritionistId, name, email, scheduledAt }) {
      const db = await pool.getConnection();
      try {
        await db.query("SET SESSION time_zone = '+00:00'");
        await db.beginTransaction();
        const [nutritionists] = await db.execute<RowDataPacket[]>(
          "SELECT id FROM users WHERE id = ? AND role = 'NUTRITIONIST' FOR UPDATE", [nutritionistId],
        );
        if (!nutritionists.length) {
          await db.rollback();
          return null;
        }
        const [windows] = await db.execute<RowDataPacket[]>(
          `SELECT id FROM availability_windows
           WHERE nutritionist_id = ? AND starts_at <= ? AND ends_at >= DATE_ADD(?, INTERVAL ? MINUTE) LIMIT 1 FOR UPDATE`,
          [nutritionistId, scheduledAt, scheduledAt, slotMinutes],
        );
        const endsAt = new Date(scheduledAt.getTime() + slotMinutes * 60_000);
        if (!windows.length || scheduledAt.getTime() <= Date.now() ||
            !isAvailabilityWindowAllowed(scheduledAt, endsAt)) {
          await db.rollback();
          return null;
        }
        const [overlaps] = await db.execute<RowDataPacket[]>(
          `SELECT id FROM appointments WHERE nutritionist_id = ?
           AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
           AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
           AND DATE_ADD(scheduled_at, INTERVAL ? MINUTE) > ? LIMIT 1 FOR UPDATE`,
          [nutritionistId, scheduledAt, slotMinutes, slotMinutes, scheduledAt],
        );
        if (overlaps.length) {
          await db.rollback();
          return null;
        }
        const [users] = await db.execute<(RowDataPacket & { id: number; role: string })[]>(
          'SELECT id, role FROM users WHERE email = ? FOR UPDATE', [email],
        );
        if (users[0] && users[0].role !== 'CLIENT') {
          await db.rollback();
          return null;
        }
        let clientId = users[0]?.id;
        if (!clientId) {
          const [created] = await db.execute<ResultSetHeader>(
            "INSERT INTO users (name, email, role) VALUES (?, ?, 'CLIENT')", [name, email],
          );
          clientId = created.insertId;
        }
        const [result] = await db.execute<ResultSetHeader>(
          "INSERT INTO appointments (client_id, nutritionist_id, scheduled_at, booking_name, status) VALUES (?, ?, ?, ?, 'PENDING')",
          [clientId, nutritionistId, scheduledAt, name],
        );
        await db.commit();
        return result.insertId;
      } catch (error) {
        await db.rollback();
        const code = error instanceof Error && 'code' in error ? error.code : undefined;
        if (code === 'ER_DUP_ENTRY' || code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') return null;
        throw error;
      } finally {
        db.release();
      }
    },
  };
}
