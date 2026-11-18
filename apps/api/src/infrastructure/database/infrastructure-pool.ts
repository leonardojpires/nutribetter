import mysql, { type Pool } from 'mysql2/promise';

// Connect with TLS and read UTC dates consistently.
export function createEnzonicPool(databaseUrl: string): Pool {
  return mysql.createPool({
    uri: databaseUrl,
    ssl: { verifyIdentity: true },
    charset: 'utf8mb4',
    connectionLimit: 10,
    waitForConnections: true,
    queueLimit: 50,
    timezone: 'Z',
  });
}
