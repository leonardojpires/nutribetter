import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { User, UserRepository } from '../../domain/users/domain-users.js';

const columns = 'id, name, email, password_hash AS passwordHash, role, questionnaire_answered AS questionnaireAnswered, created_at AS createdAt, updated_at AS updatedAt';

export function createUserRepository(pool: Pool): UserRepository {
  // Read account details by one of the two fixed lookup columns.
  async function find(column: 'id' | 'email', value: number | string): Promise<User | null> {
    const [userRows] = await pool.execute<(RowDataPacket & User)[]>(
      `SELECT ${columns} FROM users WHERE ${column} = ? LIMIT 1`, [value],
    );
    const userRow = userRows[0];
    return userRow ? { ...userRow, questionnaireAnswered: Boolean(userRow.questionnaireAnswered) } : null;
  }

  return {
    findById: (id) => find('id', id),
    findByEmail: (email) => find('email', email),
    // Keep account creation atomic and report duplicate emails to the caller.
    async createClient({ name, email, passwordHash }) {
      try {
        const [result] = await pool.execute<ResultSetHeader>(
          "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'CLIENT')",
          [name, email, passwordHash],
        );
        return result.insertId;
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return null;
        throw error;
      }
    },
  };
}
