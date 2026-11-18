import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AdminConflict, type AdminService, type Fields, type Resource } from '../../application/application-admin.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { HttpSession } from './presentation-session.js';
import { Appointment } from '../../domain/appointments/domain-appointment.js';
import { AvailabilityWindow } from '../../domain/availability/domain-availability-window.js';

// Validate identifiers against the unsigned integer columns in MySQL.
function identifier(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 4294967295 ? id : null;
}

function text(value: unknown, limit: number): string | null {
  return typeof value === 'string' && value.trim() && value.trim().length <= limit ? value.trim() : null;
}

function date(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.000)?Z$/.test(value)) return null;
  const parsedDate = new Date(value);
  return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().replace('.000Z', 'Z') === value.replace('.000Z', 'Z')
    ? parsedDate : null;
}

// Convert each resource body into the fields accepted by the repository.
function parseFields(resource: Resource, input: unknown): Fields | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const body = input as Record<string, unknown>;
  switch (resource) {
    case 'clients':
    case 'leads': {
      const name = text(body.name, 150);
      const email = text(body.email, 255)?.toLowerCase();
      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
      if (resource === 'clients') return { name, email };
      const status = body.status ?? 'NEW';
      const marketingConsent = body.marketingConsent ?? false;
      if ((status !== 'NEW' && status !== 'CONTACTED' && status !== 'CONVERTED') ||
          typeof marketingConsent !== 'boolean') return null;
      return { name, email, status, marketingConsent };
    }
    case 'appointments': {
      const clientId = identifier(body.clientId);
      const scheduledAt = date(body.scheduledAt);
      const status = body.status ?? 'PENDING';
      const notes = text(body.notes, 10000);
      const rejectionReason = text(body.rejectionReason, 1000);
      if (!clientId || !scheduledAt || (body.notes != null && notes === null) ||
          (body.rejectionReason != null && rejectionReason === null)) return null;

      const appointment = Appointment.create(scheduledAt, status);
      if (!appointment || appointment.status === 'CANCELLED' ||
          (appointment.status === 'REJECTED' && !rejectionReason)) return null;

      return {
        clientId, scheduledAt: appointment.time.startsAt, status: appointment.status, notes,
        rejectionReason: appointment.status === 'REJECTED' ? rejectionReason : null,
      };
    }
    case 'follow-ups': {
      const appointmentId = identifier(body.appointmentId);
      const notes = text(body.notes, 10000);
      return appointmentId && notes ? { appointmentId, notes } : null;
    }
    case 'lead-assessments': {
      const leadId = identifier(body.leadId);
      const { answers } = body;
      const aiReport = text(body.aiReport, 20000);
      if (!leadId || !answers || typeof answers !== 'object' || Array.isArray(answers) ||
          (body.aiReport != null && aiReport === null)) return null;
      return { leadId, answers: JSON.stringify(answers), aiReport };
    }
    case 'availability': {
      const startsAt = date(body.startsAt);
      const endsAt = date(body.endsAt);
      if (!startsAt || !endsAt) return null;

      const window = AvailabilityWindow.create(startsAt, endsAt);
      return window ? { startsAt: window.startsAt, endsAt: window.endsAt } : null;
    }
  }
}

export class NutritionistAuthorization {
  constructor(private readonly users: UserRepository, private readonly secret: string, private readonly origin: TrustedOrigins) {}

  readonly require: RequestHandler = async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD' && !isTrustedOrigin(req.get('origin'), this.origin)) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    // Resolve the session and enforce the nutritionist role.
    const id = HttpSession.userId(req.get('cookie'), this.secret);
    const user = id === null ? null : await this.users.findById(id);
    if (!user || !user.isNutritionist()) {
      res.status(user ? 403 : 401).json({ message: 'Acesso reservado ao nutricionista.' });
      return;
    }
    res.locals.nutritionistId = user.id;
    next();
  };
}

export class AdminController {
  static readonly handleConflict: ErrorRequestHandler = (error, _req, res, next) => {
    if (!(error instanceof AdminConflict)) {
    next(error);
    return;
    }

    res.status(409).json({ message: error.message });
  };

  constructor(private readonly repository: AdminService, private readonly resource: Resource) {}

  // Return one page and the cursor for the next request.
  readonly list: RequestHandler = async (req, res) => {
    const after = req.query.after;
    const afterId = after === undefined || after === '0' ? 0 : identifier(after);
    if (afterId === null) {
      res.status(400).json({ message: 'Identificador inválido.' });
      return;
    }

    const items = await this.repository.list(this.resource, res.locals.nutritionistId, afterId);
    res.json({ items, nextAfter: items.length === 100 ? items[99].id : null });
  };

  // Read a single record within the current nutritionist scope.
  readonly find: RequestHandler = async (req, res) => {
    const id = identifier(req.params.id);
    if (id === null) {
      res.status(400).json({ message: 'Identificador inválido.' });
      return;
    }

    const record = await this.repository.find(this.resource, res.locals.nutritionistId, id);
    if (!record) {
      res.status(404).json({ message: 'Registo não encontrado.' });
      return;
    }

    res.json({ item: record });
  };

  // Delete a scoped record and let MySQL cascade to its dependents.
  readonly remove: RequestHandler = async (req, res) => {
    const id = identifier(req.params.id);
    if (id === null) {
      res.status(400).json({ message: 'Identificador inválido.' });
      return;
    }

    const removed = await this.repository.remove(this.resource, res.locals.nutritionistId, id);
    if (!removed) {
      res.status(404).json({ message: 'Registo não encontrado.' });
      return;
    }

    res.status(204).end();
  };

  private save(action: 'create' | 'update'): RequestHandler {
    return async (req, res) => {
      const id = action === 'create' ? null : identifier(req.params.id);
      if (action === 'update' && id === null) {
        res.status(400).json({ message: 'Identificador inválido.' });
        return;
      }

      // Allow appointment status changes without requiring the full edit form.
      const status = req.body?.status;
      const statusOnly = this.resource === 'appointments' && action === 'update' && req.body &&
        Object.hasOwn(req.body, 'status') &&
        Object.keys(req.body).every((key) => key === 'status' || key === 'rejectionReason');
      let fields: Fields | null;
      if (statusOnly && Appointment.isStatus(status) && status !== 'CANCELLED') {
        const reason = text(req.body.rejectionReason, 1000);
        fields = status === 'REJECTED'
          ? reason ? { status, rejectionReason: reason } : null
          : req.body.rejectionReason == null ? { status, rejectionReason: null } : null;
      } else {
        fields = parseFields(this.resource, req.body);
      }
      if (!fields) {
        res.status(400).json({ message: 'Revê os campos do registo.' });
        return;
      }

      const record = await this.repository.save(this.resource, res.locals.nutritionistId, id, fields);
      if (!record) {
        res.status(404).json({ message: 'Registo não encontrado.' });
        return;
      }

      res.status(action === 'create' ? 201 : 200).json({ item: record });
    };
  }

  readonly create = this.save('create');
  readonly update = this.save('update');
}
