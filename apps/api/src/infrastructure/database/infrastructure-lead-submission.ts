import { MysqlRepository } from './infrastructure-base-repository.js';
import type { ResultSetHeader } from 'mysql2/promise';
import type { LeadSubmission, LeadSubmissionRepository } from '../../application/application-lead-submission.js';

// Persist questionnaire submissions in MySQL.
export class MysqlLeadSubmissionRepository extends MysqlRepository implements LeadSubmissionRepository {
  // Save the lead and assessment together and reject repeat submissions.
  save({ name, email, marketingConsent, answers, report, preview }: LeadSubmission, userId: number | null): Promise<boolean> {
    return this.transaction(async (connection) => {
      // Claim the submission for this account before creating the lead.
      if (userId !== null) {
        const [result] = await connection.execute<ResultSetHeader>(
          'UPDATE users SET questionnaire_answered = TRUE WHERE id = ? AND questionnaire_answered = FALSE',
          [userId],
        );
        if (result.affectedRows === 0) {
          return false;
        }
      }

      // Store the contact and assessment together in one transaction.
      const [lead] = await connection.execute<ResultSetHeader>(
        "INSERT INTO leads (name, email, status, marketing_consent) VALUES (?, ?, 'NEW', ?)",
        [name, email, marketingConsent],
      );
      await connection.execute(
        'INSERT INTO lead_assessments (lead_id, answers, ai_report, user_id, report_preview) VALUES (?, ?, ?, ?, ?)',
        [lead.insertId, JSON.stringify(answers), report, userId, preview],
      );
      return true;
    }, (saved) => saved);
  }
}
