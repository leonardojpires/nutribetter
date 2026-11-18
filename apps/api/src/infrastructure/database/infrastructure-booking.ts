import { MysqlRepository } from './infrastructure-base-repository.js';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { BookingRepository, BookingWindow } from '../../application/application-booking.js';
import { AvailabilityWindow } from '../../domain/availability/domain-availability-window.js';
import { AppointmentTime } from '../../domain/appointments/domain-appointment-time.js';
import type { Appointment } from '../../domain/appointments/domain-appointment.js';

// Build the public booking repository around the shared database pool.
export class MysqlBookingRepository extends MysqlRepository implements BookingRepository {
  // Read windows that intersect the requested range.
  async listWindows(from: Date, to: Date): Promise<BookingWindow[]> {
    // Load windows that intersect the requested date range.
    const [availabilityWindows] = await this.pool.execute<(RowDataPacket & BookingWindow)[]>(
      `SELECT w.nutritionist_id AS nutritionistId, u.name AS nutritionistName,
              w.starts_at AS startsAt, w.ends_at AS endsAt
       FROM availability_windows w JOIN users u ON u.id = w.nutritionist_id
       WHERE u.role = 'NUTRITIONIST' AND w.ends_at > ? AND w.starts_at < ?
       ORDER BY w.starts_at, u.name LIMIT 100`, [from, to],
    );

    return availabilityWindows;
  }

  // Check whether an appointment already occupies the requested interval.
  async hasOverlap(nutritionistId: number, startsAt: Date, endsAt: Date): Promise<boolean> {
    return this.findOverlap(this.pool, nutritionistId, startsAt, endsAt, false);
  }

  // Attempt a reservation within one transaction and release the connection afterward.
  async reserve({ nutritionistId, name, email, appointment }: Parameters<BookingRepository['reserve']>[0]) {
    try {
      return await this.transaction(
        (connection) => this.saveReservation(connection, appointment, nutritionistId, name, email),
        (appointmentId) => appointmentId !== null,
      );
    } catch (error) {
      if (this.isReservationConflict(error)) return null;
      throw error;
    }
  }

  // Keep the schedule locked until the appointment and any new client are saved.
  private async saveReservation(
    connection: PoolConnection,
    appointment: Appointment,
    nutritionistId: number,
    name: string,
    email: string,
  ): Promise<number | null> {
    const { startsAt, endsAt } = appointment.time;

    if (!await this.lockNutritionist(connection, nutritionistId)) return null;
    if (!await this.hasAvailableWindow(connection, nutritionistId, startsAt, endsAt)) return null;
    if (!AvailabilityWindow.create(startsAt, endsAt)) return null;
    if (await this.findOverlap(connection, nutritionistId, startsAt, endsAt, true)) return null;

    const clientId = await this.findOrCreateClient(connection, name, email);
    if (clientId === null) return null;

    return this.insertAppointment(connection, appointment, clientId, nutritionistId, name);
  }

  // Serialize reservations and administrative schedule changes for the nutritionist.
  private async lockNutritionist(connection: PoolConnection, nutritionistId: number): Promise<boolean> {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role = 'NUTRITIONIST' FOR UPDATE",
      [nutritionistId],
    );
    return rows.length > 0;
  }

  // Find an availability window that contains the entire consultation.
  private async hasAvailableWindow(
    connection: PoolConnection, nutritionistId: number, startsAt: Date, endsAt: Date,
  ): Promise<boolean> {
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM availability_windows
       WHERE nutritionist_id = ? AND starts_at <= ? AND ends_at >= ?
       LIMIT 1 FOR UPDATE`,
      [nutritionistId, startsAt, endsAt],
    );
    return rows.length > 0;
  }

  // Use a locking read when reserving and a regular read when listing slots.
  private async findOverlap(
    executor: Pool | PoolConnection, nutritionistId: number, startsAt: Date, endsAt: Date, lockRows: boolean,
  ): Promise<boolean> {
    const [rows] = await executor.execute<RowDataPacket[]>(
      `SELECT id FROM appointments
       WHERE nutritionist_id = ? AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
         AND scheduled_at < ? AND DATE_ADD(scheduled_at, INTERVAL ? MINUTE) > ?
       LIMIT 1${lockRows ? ' FOR UPDATE' : ''}`,
      [nutritionistId, endsAt, AppointmentTime.durationMinutes, startsAt],
    );
    return rows.length > 0;
  }

  // Reuse a client account or register a guest within the same transaction.
  private async findOrCreateClient(connection: PoolConnection, name: string, email: string): Promise<number | null> {
    const [[user]] = await connection.execute<(RowDataPacket & { id: number; role: string })[]>(
      'SELECT id, role FROM users WHERE email = ? FOR UPDATE', [email],
    );
    if (user) return user.role === 'CLIENT' ? user.id : null;

    const [created] = await connection.execute<ResultSetHeader>(
      "INSERT INTO users (name, email, role) VALUES (?, ?, 'CLIENT')", [name, email],
    );
    return created.insertId;
  }

  // Store the appointment and return the database-generated ID.
  private async insertAppointment(
    connection: PoolConnection, appointment: Appointment, clientId: number, nutritionistId: number, name: string,
  ): Promise<number> {
    const [created] = await connection.execute<ResultSetHeader>(
      'INSERT INTO appointments (client_id, nutritionist_id, scheduled_at, booking_name, status) VALUES (?, ?, ?, ?, ?)',
      [clientId, nutritionistId, appointment.time.startsAt, name, appointment.status],
    );
    return created.insertId;
  }

  // Translate expected write conflicts into an unavailable reservation.
  private isReservationConflict(error: unknown): boolean {
    if (!(error instanceof Error) || !('code' in error)) return false;

    return error.code === 'ER_DUP_ENTRY' || error.code === 'ER_LOCK_DEADLOCK' ||
      error.code === 'ER_LOCK_WAIT_TIMEOUT';
  }
}
