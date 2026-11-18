import type { Pool, ResultSetHeader } from 'mysql2/promise';
import type { SaveLeadSubmission } from '../../application/application-lead-submission.js';

export function createLeadSubmissionRepository(pool: Pool): SaveLeadSubmission {
  return async ({ name, email, marketingConsent, answers, report }, userId) => {
    const connection = await pool.getConnection();
    try {
      await connection.query("SET SESSION time_zone = '+00:00'");
      await connection.beginTransaction();

      // Claim the submission for this account before creating the lead.
      if (userId !== null) {
        const [result] = await connection.execute<ResultSetHeader>(
          'UPDATE users SET questionnaire_answered = TRUE WHERE id = ? AND questionnaire_answered = FALSE',
          [userId],
        );
        if (result.affectedRows === 0) {
          await connection.rollback();
          return false;
        }
      }

      // Store the contact and assessment together in one transaction.
      const [lead] = await connection.execute<ResultSetHeader>(
        "INSERT INTO leads (name, email, status, marketing_consent) VALUES (?, ?, 'NEW', ?)",
        [name, email, marketingConsent],
      );
      await connection.execute(
        'INSERT INTO lead_assessments (lead_id, answers, ai_report) VALUES (?, ?, ?)',
        [lead.insertId, JSON.stringify(answers), report],
      );
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  };
}
