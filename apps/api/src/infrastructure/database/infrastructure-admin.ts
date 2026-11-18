import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { AdminConflict, type AdminRepository, type Fields, type RecordData, type Resource } from '../../application/application-admin.js';
import type { SendAppointmentConfirmation } from '../../application/application-admin.js';

const tables = {
  clients: { name: 'users', fields: { name: 'name', email: 'email' }, scope: "role = 'CLIENT'" },
  appointments: {
    name: 'appointments',
    fields: { clientId: 'client_id', scheduledAt: 'scheduled_at', status: 'status', notes: 'notes' },
    scope: 'nutritionist_id = ?',
  },
  'follow-ups': {
    name: 'follow_ups',
    fields: { appointmentId: 'appointment_id', notes: 'notes' },
    scope: 'appointment_id IN (SELECT id FROM appointments WHERE nutritionist_id = ?)',
  },
  leads: {
    name: 'leads',
    fields: { name: 'name', email: 'email', status: 'status', marketingConsent: 'marketing_consent' },
    scope: '1 = 1',
  },
  'lead-assessments': {
    name: 'lead_assessments',
    fields: { leadId: 'lead_id', answers: 'answers', aiReport: 'ai_report' },
    scope: '1 = 1',
  },
  availability: { name: 'availability_windows', fields: { startsAt: 'starts_at', endsAt: 'ends_at' }, scope: 'nutritionist_id = ?' },
} satisfies Record<Resource, { name: string; fields: Record<string, string>; scope: string }>;

type Executor = Pool | PoolConnection;
type Row = RowDataPacket & RecordData;

function scopeValues(resource: Resource, actor: number): number[] {
  return tables[resource].scope.includes('?') ? [actor] : [];
}

async function select(db: Executor, resource: Resource, actor: number, id: number, list = false): Promise<Row[]> {
  const table = tables[resource];
  const columns = Object.entries(table.fields).map(([key, column]) => `${column} AS ${key}`);
  if (resource === 'appointments') columns.push('COALESCE(booking_name, (SELECT name FROM users WHERE users.id = appointments.client_id)) AS clientName');
  if (resource === 'follow-ups') columns.push('(SELECT scheduled_at FROM appointments WHERE appointments.id = follow_ups.appointment_id) AS appointmentDate');
  if (resource === 'lead-assessments') columns.push('(SELECT name FROM leads WHERE leads.id = lead_assessments.lead_id) AS leadName');
  const [rows] = await db.execute<Row[]>(
    `SELECT id, ${columns.join(', ')}, created_at AS createdAt, updated_at AS updatedAt
     FROM ${table.name} WHERE ${table.scope} AND id ${list ? '> ? ORDER BY id LIMIT 100' : '= ? LIMIT 1'}`,
    [...scopeValues(resource, actor), id],
  );
  return rows.map((row) => resource === 'leads'
    ? { ...row, marketingConsent: Boolean(row.marketingConsent) }
    : row);
}

async function inTransaction<T>(pool: Pool, actor: number, work: (db: PoolConnection) => Promise<T>): Promise<T> {
  const db = await pool.getConnection();
  try {
    await db.query("SET SESSION time_zone = '+00:00'");
    await db.beginTransaction();
    await db.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [actor]);
    const result = await work(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    if (code === 'ER_DUP_ENTRY') throw new AdminConflict('Já existe um registo com estes dados.');
    if (code === 'ER_ROW_IS_REFERENCED_2' || code === 'ER_NO_REFERENCED_ROW_2') {
      throw new AdminConflict('A operação entra em conflito com outro registo.');
    }
    if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') {
      throw new AdminConflict('Outra alteração está em curso. Tenta novamente.');
    }
    throw error;
  } finally {
    db.release();
  }
}

async function checkRelations(db: PoolConnection, resource: Resource, actor: number, id: number | null, fields: Fields) {
  if (resource === 'appointments') {
    const [clients] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id = ? AND role = 'CLIENT' FOR UPDATE", [fields.clientId],
    );
    if (!clients.length) throw new AdminConflict('Cliente inválido.');
    if (fields.status !== 'CANCELLED') {
      const [overlaps] = await db.execute<RowDataPacket[]>(
        `SELECT id FROM appointments
         WHERE (nutritionist_id = ? OR client_id = ?) AND id <> ?
           AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
           AND scheduled_at > DATE_SUB(?, INTERVAL 60 MINUTE)
           AND scheduled_at < DATE_ADD(?, INTERVAL 60 MINUTE)
         LIMIT 1 FOR UPDATE`,
        [actor, fields.clientId, id ?? 0, fields.scheduledAt, fields.scheduledAt],
      );
      if (overlaps.length) throw new AdminConflict('O horário coincide com outra consulta.');
    }
  }
  if (resource === 'follow-ups') {
    const [appointment] = await select(db, 'appointments', actor, Number(fields.appointmentId));
    if (appointment?.status !== 'COMPLETED') {
      throw new AdminConflict('O acompanhamento requer uma consulta concluída.');
    }
  }
  if (resource === 'availability') {
    const [overlaps] = await db.execute<RowDataPacket[]>(
      'SELECT id FROM availability_windows WHERE nutritionist_id = ? AND id <> ? AND starts_at < ? AND ends_at > ? LIMIT 1 FOR UPDATE',
      [actor, id ?? 0, fields.endsAt, fields.startsAt],
    );
    if (overlaps.length) throw new AdminConflict('Já existe disponibilidade nesse período.');

    const [appointments] = await db.execute<RowDataPacket[]>(
      `SELECT id FROM appointments
       WHERE nutritionist_id = ? AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
         AND scheduled_at < ? AND DATE_ADD(scheduled_at, INTERVAL 60 MINUTE) > ?
       LIMIT 1 FOR UPDATE`,
      [actor, fields.endsAt, fields.startsAt],
    );
    if (appointments.length) throw new AdminConflict('Já existe uma consulta marcada nesse horário.');
  }
}
export function createAdminRepository(pool: Pool, sendConfirmation: SendAppointmentConfirmation): AdminRepository {
  return {
    list: (resource, actor, after) => select(pool, resource, actor, after, true),
    async find(resource, actor, id) {
      return (await select(pool, resource, actor, id))[0] ?? null;
    },
    async save(resource, actor, id, fields) {
      const result = await inTransaction(pool, actor, async (db) => {
        const table = tables[resource];
        const [current] = id === null ? [] : await select(db, resource, actor, id);
        if (id !== null && !current) return null;
        const validationFields = resource === 'appointments' && current && !Object.hasOwn(fields, 'scheduledAt')
          ? { ...fields, clientId: Number(current.clientId), scheduledAt: new Date(String(current.scheduledAt)) }
          : fields;
        await checkRelations(db, resource, actor, id, validationFields);
        const entries: [string, Fields[string]][] = Object.entries(table.fields)
          .filter(([key]) => Object.hasOwn(fields, key))
          .map(([key, column]) => [column, fields[key]]);
        if (resource === 'appointments' && current && Object.hasOwn(fields, 'clientId') && fields.clientId !== current.clientId) {
          entries.push(['booking_name', null]);
        }

        if (id === null) {
          if (resource === 'clients') entries.push(['role', 'CLIENT']);
          if (resource === 'appointments' || resource === 'availability') entries.push(['nutritionist_id', actor]);
          const [result] = await db.execute<ResultSetHeader>(
            `INSERT INTO ${table.name} (${entries.map(([column]) => column).join(', ')})
             VALUES (${entries.map(() => '?').join(', ')})`, entries.map(([, value]) => value),
          );
          id = result.insertId;
        } else {
          await db.execute(
            `UPDATE ${table.name} SET ${entries.map(([column]) => `${column} = ?`).join(', ')}
             WHERE ${table.scope} AND id = ?`, [...entries.map(([, value]) => value), ...scopeValues(resource, actor), id],
          );
        }
        const record = (await select(db, resource, actor, id))[0] ?? null;
        if (resource !== 'appointments' || record?.status !== 'CONFIRMED' || current?.status === 'CONFIRMED') {
          return { record };
        }
        const [contacts] = await db.execute<RowDataPacket[]>(
          'SELECT client.email, nutritionist.name FROM users client JOIN users nutritionist ON nutritionist.id = ? WHERE client.id = ?',
          [actor, Number(record.clientId)],
        );
        return { record, confirmation: {
          email: String(contacts[0].email),
          nutritionist: String(contacts[0].name),
          scheduledAt: new Date(String(record.scheduledAt)),
        } };
      });
      if (!result) return null;
      if (result.confirmation) {
        await sendConfirmation(result.confirmation).catch(() => {
          console.error('[resend] Could not send appointment confirmation.');
        });
      }
      return result.record;
    },
    remove: (resource, actor, id) => inTransaction(pool, actor, async (db) => {
      const table = tables[resource];
      const [result] = await db.execute<ResultSetHeader>(
        `DELETE FROM ${table.name} WHERE ${table.scope} AND id = ?`, [...scopeValues(resource, actor), id],
      );
      return result.affectedRows > 0;
    }),
  };
}
