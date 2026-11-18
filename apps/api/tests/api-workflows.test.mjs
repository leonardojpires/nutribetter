import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { HttpApplication } from '../dist/presentation/http/presentation-app.js';
import { AuthController } from '../dist/presentation/http/presentation-auth.js';
import { AccountController } from '../dist/presentation/http/presentation-accounts.js';
import { createAccountService } from '../dist/application/application-accounts.js';
import { createAccountRouter } from '../dist/routes/route-accounts.js';
import { ClientController } from '../dist/presentation/http/presentation-client.js';
import { createClientRouter } from '../dist/routes/route-client.js';
import { createBookingService } from '../dist/application/application-booking.js';
import { MysqlBookingRepository } from '../dist/infrastructure/database/infrastructure-booking.js';
import { MysqlLeadSubmissionRepository } from '../dist/infrastructure/database/infrastructure-lead-submission.js';
import { createAuthService } from '../dist/application/application-auth.js';
import { hashPassword, verifyPassword } from '../dist/infrastructure/infrastructure-password.js';
import { createBookingRouter } from '../dist/routes/route-booking.js';
import { createLeadRouter } from '../dist/routes/route-leads.js';
import { createAdminRouter } from '../dist/routes/route-admin.js';
import { NutritionistAuthorization } from '../dist/presentation/http/presentation-admin.js';
import { AdminConflict, createAdminService } from '../dist/application/application-admin.js';
import { MysqlAdminRepository } from '../dist/infrastructure/database/infrastructure-admin.js';
import { createReportEmail } from '../dist/infrastructure/email/infrastructure-report-email.js';
import { AvailabilityWindow } from '../dist/domain/availability/domain-availability-window.js';
import { AppointmentTime } from '../dist/domain/appointments/domain-appointment-time.js';
import { User } from '../dist/domain/users/domain-users.js';
import { MysqlUserRepository } from '../dist/infrastructure/database/infrastructure-users.js';

const origin = 'http://localhost:5173';
const secret = 'local-test-secret';

test('booking service returns only free slots from repository data', async () => {
  const from = new Date('2099-01-15T09:00:00Z');
  const to = new Date('2099-01-15T12:00:00Z');
  const store = new MysqlBookingRepository({
    async execute(sql, params) {
      if (sql.includes('FROM availability_windows')) {
        return [[{ nutritionistId: 3, nutritionistName: 'Rita', startsAt: from, endsAt: to }]];
      }

      assert.match(sql, /FROM appointments/);
      return [params[3].getUTCHours() === 10 ? [{ id: 12 }] : []];
    },
  });

  const slots = await createBookingService(store).listAvailable(from, to);
  assert.deepEqual(slots.map(({ startsAt }) => startsAt), [
    '2099-01-15T09:00:00.000Z', '2099-01-15T11:00:00.000Z',
  ]);
});

test('lead repository rolls back duplicate submissions and commits the lead and assessment together', async () => {
  const actions = [];
  let affectedRows = 0;
  const repository = new MysqlLeadSubmissionRepository({
    async getConnection() {
      return {
        async query() {},
        async beginTransaction() { actions.push('begin'); },
        async rollback() { actions.push('rollback'); },
        async commit() { actions.push('commit'); },
        release() { actions.push('release'); },
        async execute(sql) {
          if (sql.startsWith('UPDATE users')) return [{ affectedRows }];
          if (sql.startsWith('INSERT INTO leads ')) {
            actions.push('lead');
            return [{ insertId: 5 }];
          }
          assert.match(sql, /^INSERT INTO lead_assessments /);
          actions.push('assessment');
          return [{ insertId: 6 }];
        },
      };
    },
  });
  const input = { name: 'Ana', email: 'ana@example.com', marketingConsent: false, answers: {}, report: 'Resumo' };

  assert.equal(await repository.save(input, 1), false);
  affectedRows = 1;
  assert.equal(await repository.save(input, 1), true);
  assert.deepEqual(actions, ['begin', 'rollback', 'release', 'begin', 'lead', 'assessment', 'commit', 'release']);
});

test('appointment creation defaults to pending and preserves confirmation behavior', () => {
  const startsAt = new Date('2030-01-15T09:00:00Z');
  assert.equal(Appointment.create(startsAt)?.status, 'PENDING');
  assert.equal(Appointment.create(startsAt, 'REJECTED')?.status, 'REJECTED');
  assert.equal(Appointment.create(startsAt, 'UNKNOWN'), null);
  assert.equal(Appointment.wasJustConfirmed('CANCELLED', 'CONFIRMED'), true);
  assert.equal(Appointment.wasJustConfirmed('CONFIRMED', 'CONFIRMED'), false);
});

test('questionnaire delivery runs only after a successful save and can fail independently', async () => {
  const calls = [];
  const submit = createSubmitQuestionnaire(async (_submission, userId) => {
    calls.push('save');
    return userId === 1;
  }, async () => {
    calls.push('send');
    throw new Error('Delivery failed');
  });
  const input = {
    name: 'Ana', email: 'ana@example.com', marketingConsent: false, token: 'draft',
    draft: { answers: {}, preview: 'Resumo', details: 'Detalhes' },
  };

  assert.equal(await submit({ ...input, userId: 2 }), null);
  assert.deepEqual(calls, ['save']);
  assert.deepEqual(await submit({ ...input, userId: 1 }), { emailAccepted: false });
  assert.deepEqual(calls, ['save', 'save', 'send']);
});

async function serve(t, routers) {
  const server = new HttpApplication(...routers).app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api';

  return (path, method = 'GET', body, cookie, requestOrigin = origin, extraHeaders = {}) => fetch(url + path, {
    method,
    headers: {
      origin: requestOrigin,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('registration starts a session and login and logout preserve the cookie contract', async (t) => {
  let user;
  const users = {
    async createClient(input) {
      if (user) return null;
      user = { ...input, id: 1, role: 'CLIENT', questionnaireAnswered: false };
      return user.id;
    },
    async findByEmail(email) { return user?.email === email ? user : null; },
    async findById(id) { return user?.id === id ? user : null; },
  };

  const auth = createAuthService(users, hashPassword, verifyPassword);
  const request = await serve(t, [new AuthController(auth, secret, origin, false).router]);
  const form = { name: ' Ana ', email: ' ANA@example.com ', password: 'example-password' };
  assert.equal((await request('/auth/register', 'POST', form, undefined, 'http://example.com')).status, 403);
  assert.equal((await request('/auth/register', 'POST', { ...form, password: 'short' })).status, 400);

  const registration = await request('/auth/register', 'POST', form);
  assert.equal(registration.status, 201);
  const profile = { id: 1, name: 'Ana', email: 'ana@example.com', role: 'CLIENT', questionnaireAnswered: false };
  assert.deepEqual(await registration.json(), { user: profile });
  const sessionCookie = registration.headers.get('set-cookie');
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Path=\/api/);
  const cookie = sessionCookie.split(';')[0];
  assert.deepEqual(await (await request('/auth/session', 'GET', undefined, cookie)).json(), { user: profile });
  assert.equal((await request('/auth/register', 'POST', form)).status, 409);
  assert.equal((await request('/auth/login', 'POST', { ...form, password: 'incorrect' })).status, 401);
  assert.equal((await request('/auth/login', 'POST', form)).status, 200);

  const logout = await request('/auth/logout', 'POST', undefined, cookie);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /nutricao_session=;/);
});

test('booking validates dates, uses the session profile and reports slot conflicts', async (t) => {
  let reservation;
  const booking = {
    async listAvailable() { return []; },
    async reserve(input) {
      if (reservation) return null;
      reservation = input;
      return 12;
    },
  };
  const users = { async findById() { return { name: 'Ana', email: 'ana@example.com' }; } };
  const request = await serve(t, [undefined, undefined, undefined, createBookingRouter(booking, origin, users, secret)]);
  assert.equal((await request('/booking/availability?from=2030-02-30&to=2030-03-01')).status, 400);
  assert.deepEqual(await (await request('/booking/availability?from=2030-03-01&to=2030-03-02')).json(), { slots: [] });
  const cookie = 'nutricao_session=' + jwt.sign({}, secret, { subject: '1' });
  const input = { nutritionistId: 3, startsAt: '2030-03-01T09:00:00.000Z' };

  assert.equal((await request('/booking', 'POST', { ...input, startsAt: 'invalid' }, cookie)).status, 400);
  const response = await request('/booking', 'POST', input, cookie);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { appointmentId: 12 });
  assert.deepEqual(reservation, { nutritionistId: 3, name: 'Ana', email: 'ana@example.com', scheduledAt: new Date(input.startsAt) });
  assert.equal((await request('/booking', 'POST', input, cookie)).status, 409);
});

test('lead preview validates answers and can only be submitted once by its owner', async (t) => {
  const answers = {
    goal: 'Ter mais energia ao longo do dia',
    routine: 'Encontrar tempo para cozinhar',
    meals: 'Quase todos os dias',
    breakfast: 'Costumo tomar todos os dias',
  };
  let saved;
  const router = createLeadRouter(async (submission, userId) => {
    saved = { ...submission, userId };
    return true;
  }, origin, secret, async (input) => {
    assert.deepEqual(input, answers);
    return { preview: 'Resumo', details: 'Detalhes' };
  }, async ({ email }) => email === 'ana@example.com');
  const request = await serve(t, [undefined, undefined, router]);
  assert.equal((await request('/leads/preview', 'POST', {})).status, 400);
  const cookie = 'nutricao_session=' + jwt.sign({}, secret, { subject: '1' });
  const preview = await request('/leads/preview', 'POST', { answers }, cookie);
  assert.equal(preview.status, 200);
  const { token } = await preview.json();
  const form = { name: 'Ana', email: 'ANA@example.com', token };

  assert.equal((await request('/leads', 'POST', form)).status, 410);
  const submitted = await request('/leads', 'POST', form, cookie);
  assert.equal(submitted.status, 201);
  assert.deepEqual(await submitted.json(), { submitted: true, userId: 1, emailAccepted: true });
  assert.deepEqual(saved, { name: 'Ana', email: 'ana@example.com', marketingConsent: false, answers,
    preview: 'Resumo', report: 'Resumo\n\nDetalhes', userId: 1 });
  assert.equal((await request('/leads', 'POST', form, cookie)).status, 410);
});

test('admin routes preserve authorization, validation, CRUD responses and conflicts', async (t) => {
  let fields;
  const appointment = { id: 12, status: 'CONFIRMED' };
  const repository = {
    async list() { return [appointment]; },
    async find(_resource, _actor, id) { return id === 12 ? appointment : null; },
    async save(resource, actor, id, input) {
      assert.equal(actor, 3);
      fields = input;
      if (resource === 'clients') return { id: 13, ...input };
      if (id !== 12) throw new AdminConflict('Horário indisponível.');
      return appointment;
    },
    async remove(_resource, _actor, id) { return id === 12; },
  };
  const users = { async findById(id) {
    return new User({
      id, name: 'Rita', email: 'rita@example.com', role: id === 3 ? 'NUTRITIONIST' : 'CLIENT',
      passwordHash: null, questionnaireAnswered: false, createdAt: new Date(), updatedAt: new Date(),
    });
  } };

  const router = createAdminRouter(repository, new NutritionistAuthorization(users, secret, origin).require);
  const request = await serve(t, [undefined, router]);
  const cookie = 'nutricao_session=' + jwt.sign({}, secret, { subject: '3' });

  assert.equal((await request('/admin/appointments')).status, 401);
  const clientCookie = 'nutricao_session=' + jwt.sign({}, secret, { subject: '1' });
  assert.equal((await request('/admin/appointments', 'GET', undefined, clientCookie)).status, 403);
  assert.equal((await request('/admin/appointments?after=invalid', 'GET', undefined, cookie)).status, 400);
  assert.deepEqual(await (await request('/admin/appointments', 'GET', undefined, cookie)).json(), { items: [appointment], nextAfter: null });
  assert.deepEqual(await (await request('/admin/appointments/12', 'GET', undefined, cookie)).json(), { item: appointment });
  assert.equal((await request('/admin/clients', 'POST', { name: 'Ana', email: 'ana@example.com' }, cookie)).status, 404);
  assert.equal((await request('/admin/clients/1', 'DELETE', undefined, cookie)).status, 404);
  assert.equal((await request('/admin/lead-assessments', 'POST', { leadId: 1, answers: {} }, cookie)).status, 404);
  const update = await request('/admin/appointments/12', 'PUT', { status: 'CONFIRMED' }, cookie);
  assert.equal(update.status, 200);
  assert.equal((await request('/admin/appointments/12', 'PUT', { status: 'REJECTED' }, cookie)).status, 400);
  assert.equal((await request('/admin/appointments/12', 'PUT', {
    status: 'REJECTED', rejectionReason: 'Indisponibilidade do nutricionista.',
  }, cookie)).status, 200);
  assert.equal((await request('/admin/appointments/12', 'PUT', { status: 'CANCELLED' }, cookie)).status, 400);
  assert.deepEqual(fields, { status: 'REJECTED', rejectionReason: 'Indisponibilidade do nutricionista.' });
  assert.equal((await request('/admin/appointments/12', 'PUT', { status: 'UNKNOWN' }, cookie)).status, 400);
  assert.equal((await request('/admin/appointments/13', 'PUT', { status: 'CONFIRMED' }, cookie)).status, 409);
  assert.equal((await request('/admin/appointments/13', 'DELETE', undefined, cookie)).status, 404);
  assert.equal((await request('/admin/appointments/12', 'DELETE', undefined, cookie)).status, 204);
});

test('user repository loads a domain user and maps the database questionnaire flag', async () => {
  const repository = new MysqlUserRepository({
    async execute(_sql, values) {
      if (values[0] !== 3) return [[]];
      return [[{
        id: 3, name: ' Rita ', email: ' RITA@example.com ', role: 'NUTRITIONIST',
        passwordHash: null, questionnaireAnswered: 1, createdAt: new Date(), updatedAt: new Date(),
      }]];
    },
  });

  const user = await repository.findById(3);
  assert.ok(user instanceof User);
  assert.equal(user.email, 'rita@example.com');
  assert.equal(user.name, 'Rita');
  assert.equal(user.questionnaireAnswered, true);
  assert.equal(user.isNutritionist(), true);
  assert.equal(await repository.findById(4), null);
});

test('appointment confirmation sends one email after the database commit', async () => {
  const scheduledAt = new Date('2030-03-01T09:00:00.000Z');
  let status = 'PENDING';
  let committed = false;
  const sent = [];
  const connection = {
    async query() {},
    async beginTransaction() { committed = false; },
    async commit() { committed = true; },
    async rollback() {},
    release() {},
    async execute(sql) {
      if (sql.includes(' AS clientName')) return [[{ id: 12, clientId: 1, status, scheduledAt }]];
      if (sql.includes('FROM users client')) return [[{ email: 'ana@example.com', nutritionist: 'Rita' }]];
      if (sql.startsWith('SELECT id FROM users') || sql.startsWith('SELECT users.id FROM users')) return [[{ id: 1 }]];
      if (sql.startsWith('SELECT id FROM appointments')) return [[]];
      if (sql.startsWith('UPDATE appointments')) {
        status = 'CONFIRMED';
        return [{ affectedRows: 1 }];
      }
      assert.fail(sql);
    },
  };
  const repository = createAdminService(new MysqlAdminRepository({ async getConnection() { return connection; } }), async (email) => {
    assert.equal(committed, true);
    sent.push(email);
  });

  await repository.save('appointments', 3, 12, { status: 'CONFIRMED' });
  await repository.save('appointments', 3, 12, { status: 'CONFIRMED' });
  assert.deepEqual(sent, [{ email: 'ana@example.com', nutritionist: 'Rita', scheduledAt }]);
});

test('Lisbon opening hours and lunch boundaries hold in winter and summer', () => {
  for (const offset of [0, 1]) {
    const date = (hour, minute = 0) => new Date(Date.UTC(2099, offset ? 6 : 0, 15, hour - offset, minute));
    assert.deepEqual(AppointmentTime.create(date(11, 30))?.endsAt, date(12, 30));
    assert.equal(AppointmentTime.create(date(12)), null);
    assert.deepEqual(AppointmentTime.create(date(14))?.startsAt, date(14));
    assert.deepEqual(AvailabilityWindow.create(date(12), date(12, 30))?.endsAt, date(12, 30));
    assert.equal(AvailabilityWindow.create(date(12), date(14)), null);
    assert.equal(AvailabilityWindow.create(date(8, 30), date(9, 30)), null);
  }
});

test('appointment times reject invalid dates and keep their validated start', () => {
  assert.equal(AppointmentTime.create(new Date(NaN)), null);
  assert.equal(AppointmentTime.create(new Date('2030-01-15T09:00:01Z')), null);

  const startsAt = new Date('2030-01-15T09:00:00Z');
  const appointmentTime = AppointmentTime.create(startsAt);
  startsAt.setUTCHours(12);
  appointmentTime.startsAt.setUTCHours(12);
  assert.equal(appointmentTime.startsAt.toISOString(), '2030-01-15T09:00:00.000Z');
});

test('report email preserves paragraphs, bullet lists and escaped text', async (t) => {
  let email;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    email = JSON.parse(options.body);
    return Response.json({ id: 'test-email' });
  });

  const sendReport = createReportEmail({
    RESEND_API_KEY: 'test-key',
    RESEND_FROM_EMAIL: 'reports@example.com',
  });
  const accepted = await sendReport({
    email: 'ana@example.com',
    preview: 'Summary',
    details: 'First line\r\nSecond line\n- First <item>\n2. Second item\n\nLast paragraph',
    token: 'test-draft',
  });

  assert.equal(accepted, true);
  assert.match(email.html, /First line<br>Second line<\/p><ul/);
  assert.match(email.html, /First &lt;item&gt;<\/li><li[^>]*>Second item<\/li><\/ul>/);
  assert.match(email.html, /<p[^>]*>Last paragraph<\/p>/);
});
import { Appointment } from '../dist/domain/appointments/domain-appointment.js';
import { createSubmitQuestionnaire } from '../dist/application/application-lead-submission.js';

test('client dashboard requires a client session and scopes cancellation to its owner', async (t) => {
  const clients = {
    async overview(userId) {
      assert.equal(userId, 1);
      return { upcoming: null, history: [], preview: 'Resumo' };
    },
    async cancel(userId, appointmentId) {
      assert.equal(userId, 1);
      return appointmentId === 12;
    },
  };
  const users = { async findById(id) { return { id, role: id === 1 ? 'CLIENT' : 'NUTRITIONIST' }; } };
  const router = createClientRouter(new ClientController(clients, users, secret, origin));
  const request = await serve(t, [undefined, undefined, undefined, undefined, router]);
  const cookieFor = (id) => 'nutricao_session=' + jwt.sign({}, secret, { subject: String(id) });
  const cookie = cookieFor(1);

  assert.equal((await request('/client')).status, 401);
  assert.equal((await request('/client', 'GET', undefined, cookieFor(2))).status, 403);
  assert.deepEqual(await (await request('/client', 'GET', undefined, cookie)).json(), {
    upcoming: null, history: [], preview: 'Resumo',
  });
  assert.equal((await request('/client/appointments/12/cancel', 'POST', undefined, cookie, 'https://other.example')).status, 403);
  assert.equal((await request('/client/appointments/99/cancel', 'POST', undefined, cookie)).status, 409);
  assert.equal((await request('/client/appointments/12/cancel', 'POST', undefined, cookie)).status, 204);
});

test('only admins can manage accounts and new nutritionists receive hashed passwords', async (t) => {
  let created;
  const summary = { id: 5, name: 'Ana', email: 'ana@example.com', createdAt: '2030-01-01', passwordHash: 'private' };
  const store = {
    async list(role) { assert.equal(role, 'CLIENT'); return [summary]; },
    async find(role, id) { return role === 'CLIENT' && id === 5 ? summary : null; },
    async remove(role, id) { return role === 'CLIENT' && id === 5; },
    async createNutritionist(input) { created = input; return true; },
  };
  const userStore = { async findById(id) {
    return new User({ ...summary, id, role: id === 1 ? 'ADMIN' : 'NUTRITIONIST',
      questionnaireAnswered: false, createdAt: new Date(), updatedAt: new Date() });
  } };
  const accounts = createAccountRouter(new AccountController(createAccountService(store, hashPassword), userStore, secret, origin));
  const clinical = createAdminRouter({}, new NutritionistAuthorization(userStore, secret, origin).require);
  const request = await serve(t, [undefined, clinical, undefined, undefined, undefined, accounts]);
  const cookie = (id) => 'nutricao_session=' + jwt.sign({}, secret, { subject: String(id) });
  const password = 'strong-password';
  const form = { name: ' Rita ', email: ' RITA@example.com ', password, role: 'ADMIN' };

  assert.equal((await request('/accounts/clients')).status, 401);
  assert.equal((await request('/accounts/clients', 'GET', undefined, cookie(2))).status, 403);
  assert.equal((await request('/admin/appointments', 'GET', undefined, cookie(1))).status, 403);
  const list = await request('/accounts/clients', 'GET', undefined, cookie(1));
  assert.deepEqual((await list.json()).items, [{ id: 5, name: 'Ana', email: 'ana@example.com', createdAt: '2030-01-01' }]);
  assert.equal((await request('/accounts/clients', 'POST', form, cookie(1))).status, 404);
  assert.equal((await request('/accounts/nutritionists', 'POST', form, cookie(1), 'https://other.example')).status, 403);
  assert.equal((await request('/accounts/nutritionists', 'POST', form, cookie(1))).status, 201);
  assert.equal(created.email, 'rita@example.com');
  assert.equal(created.role, undefined);
  assert.notEqual(created.passwordHash, password);
  assert.equal(await verifyPassword(password, created.passwordHash), true);
  assert.equal((await request('/accounts/nutritionists/5', 'DELETE', undefined, cookie(1))).status, 404);
  assert.equal((await request('/accounts/clients/5', 'DELETE', undefined, cookie(1))).status, 204);
});

test('clinical client list and details use the nutritionist appointment scope', async () => {
  const calls = [];
  const repository = new MysqlAdminRepository({
    async execute(sql, params) { calls.push({ sql, params }); return [[]]; },
  });

  await repository.list('clients', 3, 0);
  await repository.find('clients', 3, 5);
  assert.deepEqual(calls.map(({ params }) => params), [[3, 0], [3, 5]]);
  for (const { sql } of calls) assert.match(sql, /EXISTS \(SELECT 1 FROM appointments WHERE client_id = users\.id AND nutritionist_id = \?\)/);
});

test('CORS allows credentialed requests and preflight only from trusted frontends', async (t) => {
  const deployedOrigin = 'https://nutribetter.example';
  const allowed = [origin, deployedOrigin];
  const auth = new AuthController({ async register() {
    return { id: 1, name: 'Ana', email: 'ana@example.com', role: 'CLIENT', questionnaireAnswered: false };
  } }, secret, allowed, true, true).router;
  const request = await serve(t, [auth, undefined, undefined, undefined, undefined, undefined, allowed]);
  const preflight = { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' };
  const headers = await request('/auth/register', 'OPTIONS', undefined, undefined, deployedOrigin, preflight);
  assert.equal(headers.status, 204);
  assert.equal(headers.headers.get('access-control-allow-origin'), deployedOrigin);
  assert.equal(headers.headers.get('access-control-allow-credentials'), 'true');
  assert.match(headers.headers.get('vary'), /origin/i);

  const rejected = await request('/auth/register', 'OPTIONS', undefined, undefined, 'https://untrusted.example', preflight);
  assert.equal(rejected.status, 403);
  assert.equal(rejected.headers.get('access-control-allow-origin'), null);
  const form = { name: 'Ana', email: 'ana@example.com', password: 'test-password-123' };
  assert.equal((await request('/auth/register', 'POST', form, undefined, 'https://untrusted.example')).status, 403);

  const registered = await request('/auth/register', 'POST', form, undefined, deployedOrigin);
  assert.equal(registered.status, 201);
  assert.equal(registered.headers.get('access-control-allow-origin'), deployedOrigin);
  assert.match(registered.headers.get('set-cookie'), /HttpOnly.*Secure.*SameSite=None/);
});
