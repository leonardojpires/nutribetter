import { MysqlRepository } from './infrastructure-base-repository.js';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { User, type UserData, type UserRepository } from '../../domain/users/domain-users.js';

const columns = 'id, name, email, password_hash AS passwordHash, role, questionnaire_answered AS questionnaireAnswered, created_at AS createdAt, updated_at AS updatedAt';

type UserRow = RowDataPacket & Omit<UserData, 'questionnaireAnswered'> & {
  questionnaireAnswered: number | boolean;
};

// Build the MySQL adapter for reading and creating user accounts.
export class MysqlUserRepository extends MysqlRepository implements UserRepository {
  // Read account details by one of the two fixed lookup columns.
  private async find(column: 'id' | 'email', value: number | string): Promise<User | null> {
    const [userRows] = await this.pool.execute<UserRow[]>(
      `SELECT ${columns} FROM users WHERE ${column} = ? LIMIT 1`, [value],
    );
    const userRow = userRows[0];
    return userRow ? new User({
      ...userRow,
      questionnaireAnswered: Boolean(userRow.questionnaireAnswered),
    }) : null;
  }

  // Load a user by the account ID stored in the session.
  findById(id: number) {
    return this.find('id', id);
  }

  // Load a user by the email address used to sign in.
  findByEmail(email: string) {
    return this.find('email', email);
  }

  // Keep account creation atomic and report duplicate emails to the caller.
  async createClient({ name, email, passwordHash }: Parameters<UserRepository['createClient']>[0]) {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'CLIENT')",
        [name, email, passwordHash],
      );
      return result.insertId;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return null;
      throw error;
    }
  }
}
