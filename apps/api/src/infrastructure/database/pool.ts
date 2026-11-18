import mysql, { type Pool } from 'mysql2/promise';

export interface DatabaseSettings {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
  readonly password: string;
}

export function createDatabasePool(settings: DatabaseSettings): Pool {
  return mysql.createPool({
    host: settings.host,
    port: settings.port,
    database: settings.name,
    user: settings.user,
    password: settings.password,
    charset: 'utf8mb4',
    connectionLimit: 10,
    waitForConnections: true,
    queueLimit: 50,
    timezone: 'Z',
  });
}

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
