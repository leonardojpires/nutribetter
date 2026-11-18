import { createApp } from './presentation/http/app.js';
import { readDatabaseUrl, readEnvironment } from './infrastructure/config/env.js';
import { createEnzonicPool } from './infrastructure/database/pool.js';
import { createUserRepository } from './infrastructure/database/users.js';
import { createAuthRouter } from './presentation/http/auth.js';
import { createAdminRepository } from './infrastructure/database/admin.js';
import { requireNutritionist } from './presentation/http/admin.js';
import { createAdminRouter } from './routes/admin.js';
import { createLeadRouter } from './routes/leads.js';
import { createLeadSubmissionRepository } from './infrastructure/database/lead-submission.js';
import { createQuestionnaireReport } from './infrastructure/groq/questionnaire-report.js';
import { createReportEmail } from './infrastructure/email/report-email.js';
import { createAppointmentEmail } from './infrastructure/email/appointment-email.js';
import { createBookingRepository } from './infrastructure/database/booking.js';
import { createBookingRouter } from './routes/booking.js';

const environment = readEnvironment();
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('JWT_SECRET must contain at least 32 bytes');
}
const pool = createEnzonicPool(readDatabaseUrl());
const users = createUserRepository(pool);
const auth = createAuthRouter(users, secret, environment.webOrigin, environment.nodeEnv === 'production');
const admin = createAdminRouter(createAdminRepository(pool, createAppointmentEmail()), requireNutritionist(users, secret, environment.webOrigin));
const leads = createLeadRouter(
  createLeadSubmissionRepository(pool), environment.webOrigin, secret,
  createQuestionnaireReport(environment.groq), createReportEmail(),
);
const booking = createBookingRouter(createBookingRepository(pool), environment.webOrigin, users, secret);
const app = createApp(auth, admin, leads, booking);

app.listen(environment.port, environment.host, () => {
  console.log(`API listening at http://${environment.host}:${environment.port}`);
});
