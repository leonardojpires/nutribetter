import type { ResultSetHeader } from 'mysql2/promise';
import { readDatabaseUrl } from '../src/infrastructure/config/infrastructure-env.js';
import { createEnzonicPool } from '../src/infrastructure/database/infrastructure-pool.js';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Indica o e-mail de uma conta dedicada à administração.');
  }

  const pool = createEnzonicPool(readDatabaseUrl());
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE users SET role = 'ADMIN'
       WHERE email = ? AND role = 'CLIENT' AND password_hash IS NOT NULL
         AND questionnaire_answered = FALSE
         AND NOT EXISTS (SELECT 1 FROM appointments WHERE client_id = users.id)`,
      [email],
    );
    if (!result.affectedRows) throw new Error('Não foi encontrada uma conta de cliente elegível para promoção.');

    console.log('Conta promovida a ADMIN.');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error && !('code' in error) ? error.message : 'Não foi possível promover a conta.';
  console.error(message);
  process.exitCode = 1;
});
