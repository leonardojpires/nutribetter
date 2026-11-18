import { createBookingService } from './application/application-booking.js';
import { createAuthService } from './application/application-auth.js';
import { hashPassword, verifyPassword } from './infrastructure/infrastructure-password.js';
import { createAdminService } from './application/application-admin.js';
import { HttpApplication } from './presentation/http/presentation-app.js';
import { readDatabaseUrl, readEnvironment } from './infrastructure/config/infrastructure-env.js';
import { createEnzonicPool } from './infrastructure/database/infrastructure-pool.js';
import { MysqlUserRepository } from './infrastructure/database/infrastructure-users.js';
import { AuthController } from './presentation/http/presentation-auth.js';
import { MysqlAdminRepository } from './infrastructure/database/infrastructure-admin.js';
import { NutritionistAuthorization } from './presentation/http/presentation-admin.js';
import { createAdminRouter } from './routes/route-admin.js';
import { createLeadRouter } from './routes/route-leads.js';
import { MysqlLeadSubmissionRepository } from './infrastructure/database/infrastructure-lead-submission.js';
import { createQuestionnaireReport } from './infrastructure/groq/infrastructure-questionnaire-report.js';
import { createReportEmail } from './infrastructure/email/infrastructure-report-email.js';
import { createAppointmentEmail } from './infrastructure/email/infrastructure-appointment-email.js';
import { MysqlBookingRepository } from './infrastructure/database/infrastructure-booking.js';
import { createBookingRouter } from './routes/route-booking.js';
import { MysqlClientRepository } from './infrastructure/database/infrastructure-client.js';
import { ClientController } from './presentation/http/presentation-client.js';
import { createClientRouter } from './routes/route-client.js';
import { createAccountService } from './application/application-accounts.js';
import { MysqlAccountRepository } from './infrastructure/database/infrastructure-accounts.js';
import { AccountController } from './presentation/http/presentation-accounts.js';
import { createAccountRouter } from './routes/route-accounts.js';

// Read server settings before creating external clients.
const environment = readEnvironment();
const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must contain at least 32 bytes');
}

// Share the database pool and user repository across the routers.
const { allowedWebOrigins } = environment;
const pool = createEnzonicPool(readDatabaseUrl());
const users = new MysqlUserRepository(pool);

// Connect each HTTP workflow to its concrete dependencies.
const authService = createAuthService(users, hashPassword, verifyPassword);
const auth = new AuthController(authService, secret, allowedWebOrigins, environment.nodeEnv === 'production', environment.crossSiteCookies).router;
const admin = createAdminRouter(
  createAdminService(new MysqlAdminRepository(pool), createAppointmentEmail()),
  new NutritionistAuthorization(users, secret, allowedWebOrigins).require,
);
const leadStore = new MysqlLeadSubmissionRepository(pool);
const leads = createLeadRouter(
  leadStore.save.bind(leadStore),
  allowedWebOrigins,
  secret,
  createQuestionnaireReport(environment.groq),
  createReportEmail(),
);
const booking = createBookingRouter(createBookingService(new MysqlBookingRepository(pool)), allowedWebOrigins, users, secret);

const client = createClientRouter(new ClientController(new MysqlClientRepository(pool), users, secret, allowedWebOrigins));
const accounts = createAccountService(new MysqlAccountRepository(pool), hashPassword);
const accountRouter = createAccountRouter(new AccountController(accounts, users, secret, allowedWebOrigins));
const { app } = new HttpApplication(auth, admin, leads, booking, client, accountRouter, allowedWebOrigins);

// Start accepting requests after wiring the API.
app.listen(environment.port, environment.host, () => {
  console.log(`API listening at http://${environment.host}:${environment.port}`);
});
