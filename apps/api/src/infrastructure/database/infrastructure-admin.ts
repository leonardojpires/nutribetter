import { MysqlRepository } from './infrastructure-base-repository.js';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  AdminConflict, type AdminRepository, type Fields, type RecordData, type Resource, type SendAppointmentConfirmation,
} from '../../application/application-admin.js';

type Executor = Pool | PoolConnection;
type Row = RowDataPacket & RecordData;
type Confirmation = Parameters<SendAppointmentConfirmation>[0];

// Read confirmation details from the same transaction as the appointment update.
async function appointmentConfirmation(connection: PoolConnection, nutritionistId: number, appointment: Row): Promise<Confirmation> {
  const [contactRows] = await connection.execute<(RowDataPacket & { email: string; nutritionist: string })[]>(
    `SELECT client.email, nutritionist.name AS nutritionist
     FROM users client JOIN users nutritionist ON nutritionist.id = ?
     WHERE client.id = ?`,
    [nutritionistId, Number(appointment.clientId)],
  );

  return {
    email: contactRows[0].email,
    nutritionist: contactRows[0].nutritionist,
    scheduledAt: new Date(String(appointment.scheduledAt)),
  };
}

// Translate known MySQL write failures into administrative conflicts.
function mapAdminWriteError(error: unknown): unknown {
  const errorCode = error instanceof Error && 'code' in error ? error.code : undefined;
  if (errorCode === 'ER_DUP_ENTRY') return new AdminConflict('Já existe um registo com estes dados.');
  if (errorCode === 'ER_ROW_IS_REFERENCED_2' || errorCode === 'ER_NO_REFERENCED_ROW_2') {
    return new AdminConflict('A operação entra em conflito com outro registo.');
  }
  if (errorCode === 'ER_LOCK_DEADLOCK' || errorCode === 'ER_LOCK_WAIT_TIMEOUT') {
    return new AdminConflict('Outra alteração está em curso. Tenta novamente.');
  }
  return error;
}

// Run an administrative write while holding the nutritionist row lock.
// Require a valid client and check both schedules for conflicts.
async function checkAppointmentRelations(connection: PoolConnection, nutritionistId: number, id: number | null, fields: Fields): Promise<void> {
  const [clients] = await connection.execute<RowDataPacket[]>(
    `SELECT users.id FROM users WHERE users.id = ? AND users.role = 'CLIENT'
       AND EXISTS (SELECT 1 FROM appointments WHERE client_id = users.id AND nutritionist_id = ?)
     FOR UPDATE`, [fields.clientId, nutritionistId],
  );
  if (!clients.length) throw new AdminConflict('Cliente inválido.');
  if (fields.status !== 'CANCELLED' && fields.status !== 'REJECTED') {
    const [overlaps] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM appointments
       WHERE (nutritionist_id = ? OR client_id = ?) AND id <> ?
         AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
         AND scheduled_at > DATE_SUB(?, INTERVAL 60 MINUTE)
         AND scheduled_at < DATE_ADD(?, INTERVAL 60 MINUTE)
       LIMIT 1 FOR UPDATE`,
      [nutritionistId, fields.clientId, id ?? 0, fields.scheduledAt, fields.scheduledAt],
    );
    if (overlaps.length) throw new AdminConflict('O horário coincide com outra consulta.');
  }
}

// Reject overlaps with existing availability or active appointments.
async function checkAvailabilityConflicts(connection: PoolConnection, nutritionistId: number, id: number | null, fields: Fields): Promise<void> {
  const [overlaps] = await connection.execute<RowDataPacket[]>(
    'SELECT id FROM availability_windows WHERE nutritionist_id = ? AND id <> ? AND starts_at < ? AND ends_at > ? LIMIT 1 FOR UPDATE',
    [nutritionistId, id ?? 0, fields.endsAt, fields.startsAt],
  );
  if (overlaps.length) throw new AdminConflict('Já existe disponibilidade nesse período.');

  const [appointments] = await connection.execute<RowDataPacket[]>(
    `SELECT id FROM appointments
     WHERE nutritionist_id = ? AND status IN ('PENDING', 'CONFIRMED', 'COMPLETED')
       AND scheduled_at < ? AND DATE_ADD(scheduled_at, INTERVAL 60 MINUTE) > ?
     LIMIT 1 FOR UPDATE`,
    [nutritionistId, fields.endsAt, fields.startsAt],
  );
  if (appointments.length) throw new AdminConflict('Já existe uma consulta marcada nesse horário.');
}

// Build the administrative repository with its database and confirmation sender.
export class MysqlAdminRepository extends MysqlRepository implements AdminRepository {
  // Keep SQL table names, writable columns, and access scopes on a fixed list.
  private static readonly tables = {
    clients: {
      name: 'users', fields: { name: 'name', email: 'email' },
      scope: "role = 'CLIENT' AND EXISTS (SELECT 1 FROM appointments WHERE client_id = users.id AND nutritionist_id = ?)",
    },
    appointments: {
      name: 'appointments',
      fields: {
        clientId: 'client_id', scheduledAt: 'scheduled_at', status: 'status', notes: 'notes',
        rejectionReason: 'rejection_reason',
      },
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

  // List the next page of records visible to the nutritionist.
  list(resource: Resource, nutritionistId: number, after: number) {
    return this.select(this.pool, resource, nutritionistId, after, true);
  }

  // Find one record by ID within the resource scope.
  async find(resource: Resource, nutritionistId: number, id: number) {
    return (await this.select(this.pool, resource, nutritionistId, id))[0] ?? null;
  }
  // Persist a record and return the confirmation details with the saved data.
  async save(resource: Resource, nutritionistId: number, id: number | null, fields: Fields) {
    return this.write(nutritionistId, async (connection) => {
      const table = MysqlAdminRepository.tables[resource];
      const [existingRecord] = id === null ? [] : await this.select(connection, resource, nutritionistId, id);
      if (id !== null && !existingRecord) return null;

      // A status-only update still needs the existing client and time for validation.
      const fieldsToValidate = resource === 'appointments' && existingRecord && !Object.hasOwn(fields, 'scheduledAt')
        ? { ...fields, clientId: Number(existingRecord.clientId), scheduledAt: new Date(String(existingRecord.scheduledAt)) }
        : fields;
      await this.checkRelations(connection, resource, nutritionistId, id, fieldsToValidate);

      // Build the write from allowed fields only.
      const columnValues: [string, Fields[string]][] = Object.entries(table.fields)
        .filter(([key]) => Object.hasOwn(fields, key))
        .map(([key, column]) => [column, fields[key]]);
      if (resource === 'appointments' && existingRecord && Object.hasOwn(fields, 'clientId') && fields.clientId !== existingRecord.clientId) {
        columnValues.push(['booking_name', null]);
      }

      // Set ownership and role on the server when creating a record.
      if (id === null) {
        if (resource === 'clients') columnValues.push(['role', 'CLIENT']);
        if (resource === 'appointments' || resource === 'availability') columnValues.push(['nutritionist_id', nutritionistId]);
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT INTO ${table.name} (${columnValues.map(([column]) => column).join(', ')})
           VALUES (${columnValues.map(() => '?').join(', ')})`, columnValues.map(([, value]) => value),
        );
        id = result.insertId;
      } else {
        await connection.execute(
          `UPDATE ${table.name} SET ${columnValues.map(([column]) => `${column} = ?`).join(', ')}
           WHERE ${table.scope} AND id = ?`, [...columnValues.map(([, value]) => value), ...this.scopeValues(resource, nutritionistId), id],
        );
      }

      const record = (await this.select(connection, resource, nutritionistId, id))[0] ?? null;
      // Read contact data with the saved record while the transaction is open.
      const confirmation = resource === 'appointments' && record?.status === 'CONFIRMED'
        ? await appointmentConfirmation(connection, nutritionistId, record)
        : null;

      return { record, previousStatus: existingRecord?.status, confirmation };
    });
  }

  // Delete a scoped record and report whether it existed.
  remove(resource: Resource, nutritionistId: number, id: number) {
    return this.write(nutritionistId, async (connection) => {
      const table = MysqlAdminRepository.tables[resource];
      const [result] = await connection.execute<ResultSetHeader>(
        `DELETE FROM ${table.name} WHERE ${table.scope} AND id = ?`, [...this.scopeValues(resource, nutritionistId), id],
      );
      return result.affectedRows > 0;
    });
  }

  // Lock the nutritionist before a write and translate known database conflicts.
  private async write<T>(nutritionistId: number, runQueries: (connection: PoolConnection) => Promise<T>): Promise<T> {
    try {
      return await this.transaction(async (connection) => {
        await connection.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [nutritionistId]);
        return runQueries(connection);
      });
    } catch (error) {
      throw mapAdminWriteError(error);
    }
  }

  // Bind the nutritionist ID only for resources with an ownership filter.
  private scopeValues(resource: Resource, nutritionistId: number): number[] {
    return MysqlAdminRepository.tables[resource].scope.includes('?') ? [nutritionistId] : [];
  }

  // Read a scoped record or a page of records using the resource column mapping.
  private async select(connection: Executor, resource: Resource, nutritionistId: number, id: number, list = false): Promise<Row[]> {
    const table = MysqlAdminRepository.tables[resource];
    // Alias database columns to the field names used by the API.
    const columns = Object.entries(table.fields).map(([key, column]) => `${column} AS ${key}`);
    if (resource === 'appointments') columns.push('COALESCE(booking_name, (SELECT name FROM users WHERE users.id = appointments.client_id)) AS clientName');
    if (resource === 'follow-ups') columns.push('(SELECT scheduled_at FROM appointments WHERE appointments.id = follow_ups.appointment_id) AS appointmentDate');
    if (resource === 'lead-assessments') {
      columns.push('report_preview AS reportPreview',
        '(SELECT name FROM leads WHERE leads.id = lead_assessments.lead_id) AS leadName');
    }
    const [rows] = await connection.execute<Row[]>(
      `SELECT id, ${columns.join(', ')}, created_at AS createdAt, updated_at AS updatedAt
       FROM ${table.name} WHERE ${table.scope} AND id ${list ? '> ? ORDER BY id LIMIT 100' : '= ? LIMIT 1'}`,
      [...this.scopeValues(resource, nutritionistId), id],
    );
    return rows.map((row) => resource === 'leads'
      ? { ...row, marketingConsent: Boolean(row.marketingConsent) }
      : row);
  }

  // Only allow follow-ups on completed appointments owned by this nutritionist.
  private async checkFollowUpAppointment(connection: PoolConnection, nutritionistId: number, fields: Fields): Promise<void> {
    const [appointment] = await this.select(connection, 'appointments', nutritionistId, Number(fields.appointmentId));
    if (appointment?.status !== 'COMPLETED') {
      throw new AdminConflict('O acompanhamento requer uma consulta concluída.');
    }
  }

  // Run the relation checks required by the resource being saved.
  private async checkRelations(
    connection: PoolConnection,
    resource: Resource,
    nutritionistId: number,
    id: number | null,
    fields: Fields,
  ): Promise<void> {
    switch (resource) {
      case 'appointments':
        return checkAppointmentRelations(connection, nutritionistId, id, fields);
      case 'follow-ups':
        return this.checkFollowUpAppointment(connection, nutritionistId, fields);
      case 'availability':
        return checkAvailabilityConflicts(connection, nutritionistId, id, fields);
    }
  }
}
