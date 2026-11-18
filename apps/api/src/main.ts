import { createApp } from './presentation/http/app.js';
import { readDatabaseUrl, readEnvironment } from './infrastructure/config/env.js';
import { createEnzonicPool } from './infrastructure/database/pool.js';
import { createUserRepository } from './infrastructure/database/users.js';
import { createAuthRouter } from './presentation/http/auth.js';

const environment = readEnvironment();
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must contain at least 32 bytes');
}
const users = createUserRepository(createEnzonicPool(readDatabaseUrl()));
const app = createApp(createAuthRouter(users, secret, environment.webOrigin, environment.nodeEnv === 'production'));

app.listen(environment.port, environment.host, () => {
  console.log(`API listening at http://${environment.host}:${environment.port}`);
});
