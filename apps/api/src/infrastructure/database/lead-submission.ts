import type { Pool, ResultSetHeader } from 'mysql2/promise';
import type { SaveLeadSubmission } from '../../application/lead-submission.js';

export function createLeadSubmissionRepository(pool: Pool): SaveLeadSubmission {
  return async ({ name, email, marketingConsent, answers }) => {
    const connection = await pool.getConnection();
    try {
      await connection.query("SET SESSION time_zone = '+00:00'");
      await connection.beginTransaction();
      const [lead] = await connection.execute <ResultSetHeader>(
        "INSERT INTO leads (name, email, status, marketing_consent) VALUES (?, ?, 'NEW', ?)",
        [name, email, marketingConsent],
      );
      await connection.execute(
        'INSERT INTO lead_assessments (lead_id, answers) VALUES (?, ?)',
        [lead.insertId, JSON.stringify(answers)],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  };
}
