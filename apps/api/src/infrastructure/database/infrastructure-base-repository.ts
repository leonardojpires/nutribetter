import type { Pool, PoolConnection } from 'mysql2/promise';

export abstract class MysqlRepository {
  constructor(protected readonly pool: Pool) {}

  // Manage the connection lifecycle and commit only accepted writes.
  protected async transaction<T>(
    run: (connection: PoolConnection) => Promise<T>,
    shouldCommit: (result: T) => boolean = () => true,
  ): Promise<T> {
    const connection = await this.pool.getConnection();

    try {
      await connection.query("SET SESSION time_zone = '+00:00'");
      await connection.beginTransaction();
      const result = await run(connection);

      if (shouldCommit(result)) await connection.commit();
      else await connection.rollback();

      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}
