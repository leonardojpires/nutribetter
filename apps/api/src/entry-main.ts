import { createApp } from './presentation/http/presentation-app.js';
import { readDatabaseUrl, readEnvironment } from './infrastructure/config/infrastructure-env.js';
import { createEnzonicPool } from './infrastructure/database/infrastructure-pool.js';
import { createUserRepository } from './infrastructure/database/infrastructure-users.js';
import { createAuthRouter } from './presentation/http/presentation-auth.js';
import { createAdminRepository } from './infrastructure/database/infrastructure-admin.js';
import { requireNutritionist } from './presentation/http/presentation-admin.js';
import { createAdminRouter } from './routes/route-admin.js';
import { createLeadRouter } from './routes/route-leads.js';
import { createLeadSubmissionRepository } from './infrastructure/database/infrastructure-lead-submission.js';
import { createQuestionnaireReport } from './infrastructure/groq/infrastructure-questionnaire-report.js';
import { createReportEmail } from './infrastructure/email/infrastructure-report-email.js';
import { createAppointmentEmail } from './infrastructure/email/infrastructure-appointment-email.js';
import { createBookingRepository } from './infrastructure/database/infrastructure-booking.js';
import { createBookingRouter } from './routes/route-booking.js';

// Read server settings before creating external clients.
const environment = readEnvironment();
const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must contain at least 32 bytes');
}

// Share the database pool and user repository across the routers.
const { webOrigin } = environment;
const pool = createEnzonicPool(readDatabaseUrl());
const users = createUserRepository(pool);

// Connect each HTTP workflow to its concrete dependencies.
const auth = createAuthRouter(users, secret, webOrigin, environment.nodeEnv === 'production');
const admin = createAdminRouter(
  createAdminRepository(pool, createAppointmentEmail()),
  requireNutritionist(users, secret, webOrigin),
);
const leads = createLeadRouter(
  createLeadSubmissionRepository(pool),
  webOrigin,
  secret,
  createQuestionnaireReport(environment.groq),
  createReportEmail(),
);
const booking = createBookingRouter(createBookingRepository(pool), webOrigin, users, secret);

const app = createApp(auth, admin, leads, booking);

// Start accepting requests after wiring the API.
app.listen(environment.port, environment.host, () => {
  console.log(`API listening at http://${environment.host}:${environment.port}`);
});
