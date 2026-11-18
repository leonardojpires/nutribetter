import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { readDatabaseUrl } from '../src/infrastructure/config/infrastructure-env.js';

async function main(): Promise<void> {
  // Run only one of the three supported database operations.
  const operation = process.argv[2];
  if (operation !== 'schema' && operation !== 'migrations' && operation !== 'seeds') {
    throw new Error('Choose schema, migrations, or seeds.');
  }

  const databaseUrl = readDatabaseUrl();
  if (operation === 'seeds' && process.env.NODE_ENV !== 'development') {
    throw new Error('Seeds require NODE_ENV=development.');
  }

  // Resolve SQL files from the repository and run them in filename order.
  const root = fileURLToPath(new URL('../../../database/', import.meta.url));
  const directory = operation === 'schema' ? root : join(root, operation);
  const files = operation === 'schema' ? ['schema.sql'] : (
    await readdir(directory, { withFileTypes: true })
  ).filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name).sort();

  if (files.length === 0) throw new Error(`No SQL files found for ${operation}.`);

  const connection = await mysql.createConnection({
    uri: databaseUrl,
    ssl: {},
    multipleStatements: true,
    charset: 'utf8mb4',
  }).catch(() => {
    throw new Error('Could not connect to MySQL. Check DATABASE_* settings.');
  });

  // Stop on the first failed file and always close the database connection.
  try {
    for (const file of files) {
      const sql = await readFile(join(directory, file), 'utf8');
      await connection.query(sql).catch((error: { code?: string }) => {
        throw new Error(`${file} failed (${error.code ?? 'MySQL error'}).`);
      });
      console.log(`Applied ${file}`);
    }
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'SQL execution failed.');
  process.exitCode = 1;
});
