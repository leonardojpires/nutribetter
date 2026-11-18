import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AccountRepository, AccountSummary, ManagedRole } from '../../application/application-accounts.js';
import { MysqlRepository } from './infrastructure-base-repository.js';

export class MysqlAccountRepository extends MysqlRepository implements AccountRepository {
  // Select only the information needed to manage accounts.
  async list(role: ManagedRole, after: number) {
    const [rows] = await this.pool.execute<(RowDataPacket & AccountSummary)[]>(
      'SELECT id, name, email, created_at AS createdAt FROM users WHERE role = ? AND id > ? ORDER BY id LIMIT 100',
      [role, after],
    );
    return rows;
  }

  async find(role: ManagedRole, id: number) {
    const [[account]] = await this.pool.execute<(RowDataPacket & AccountSummary)[]>(
      'SELECT id, name, email, created_at AS createdAt FROM users WHERE role = ? AND id = ?', [role, id],
    );
    return account ?? null;
  }

  // Scope deletion to the account type selected by the route.
  async remove(role: ManagedRole, id: number) {
    const [result] = await this.pool.execute<ResultSetHeader>('DELETE FROM users WHERE role = ? AND id = ?', [role, id]);
    return result.affectedRows === 1;
  }

  async createNutritionist({ name, email, passwordHash }: Parameters<AccountRepository['createNutritionist']>[0]) {
    try {
      await this.pool.execute(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'NUTRITIONIST')", [name, email, passwordHash],
      );
      return true;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return false;
      throw error;
    }
  }
}
