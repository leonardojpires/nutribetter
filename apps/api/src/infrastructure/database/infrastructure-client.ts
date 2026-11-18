import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ClientAppointment, ClientRepository } from '../../application/application-client.js';
import { MysqlRepository } from './infrastructure-base-repository.js';

export class MysqlClientRepository extends MysqlRepository implements ClientRepository {
  private static readonly appointmentQuery = `
    SELECT a.id, a.scheduled_at AS scheduledAt, a.status, a.rejection_reason AS rejectionReason,
           u.name AS nutritionistName
    FROM appointments a JOIN users u ON u.id = a.nutritionist_id
    WHERE a.client_id = ?`;

  // Read the next booking, recent history and the assessment tied to this account.
  async overview(userId: number) {
    const sql = MysqlClientRepository.appointmentQuery;
    const [upcoming, history, assessments] = await Promise.all([
      this.pool.execute<(RowDataPacket & ClientAppointment)[]>(
        `${sql} AND a.status IN ('PENDING', 'CONFIRMED') AND a.scheduled_at > UTC_TIMESTAMP()
         ORDER BY a.scheduled_at, a.id LIMIT 1`, [userId],
      ),
      this.pool.execute<(RowDataPacket & ClientAppointment)[]>(
        `${sql} AND (a.status IN ('CANCELLED', 'REJECTED', 'COMPLETED') OR a.scheduled_at <= UTC_TIMESTAMP())
         ORDER BY a.scheduled_at DESC, a.id DESC LIMIT 5`, [userId],
      ),
      this.pool.execute<(RowDataPacket & { preview: string | null })[]>(
        'SELECT report_preview AS preview FROM lead_assessments WHERE user_id = ? ORDER BY id DESC LIMIT 1',
        [userId],
      ),
    ]);

    return { upcoming: upcoming[0][0] ?? null, history: history[0], preview: assessments[0][0]?.preview ?? null };
  }

  // Cancel only a future active appointment owned by the signed-in client.
  async cancel(userId: number, appointmentId: number): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE appointments SET status = 'CANCELLED'
       WHERE id = ? AND client_id = ? AND status IN ('PENDING', 'CONFIRMED')
         AND scheduled_at > UTC_TIMESTAMP()`,
      [appointmentId, userId],
    );
    return result.affectedRows === 1;
  }
}
