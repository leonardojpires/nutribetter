import type { RequestHandler } from 'express';
import { AdminConflict, type AdminRepository, type Fields, type Resource } from '../../application/application-admin.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { sessionUserId } from './presentation-session.js';
import { isAppointmentStartAllowed, isAvailabilityWindowAllowed } from '../../domain/availability/domain-business-hours.js';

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
  const result = new Date(value);
  return Number.isFinite(result.getTime()) && result.toISOString().replace('.000Z', 'Z') === value.replace('.000Z', 'Z')
    ? result : null;
}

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
      if (!clientId || !scheduledAt || (body.notes != null && notes === null) ||
          !isAppointmentStartAllowed(scheduledAt) ||
          (status !== 'PENDING' && status !== 'CONFIRMED' && status !== 'CANCELLED' && status !== 'COMPLETED')) return null;
      return { clientId, scheduledAt, status, notes };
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
      return startsAt && endsAt && isAvailabilityWindowAllowed(startsAt, endsAt) ? { startsAt, endsAt } : null;
    }
  }
}

export function requireNutritionist(users: UserRepository, secret: string, origin: string): RequestHandler {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.get('origin') !== origin) {
      res.status(403).json({ message: 'Origem inválida.' });
      return;
    }
    const id = sessionUserId(req.get('cookie'), secret);
    const user = id === null ? null : await users.findById(id);
    if (!user || user.role !== 'NUTRITIONIST') {
      res.status(user ? 403 : 401).json({ message: 'Acesso reservado ao nutricionista.' });
      return;
    }
    res.locals.nutritionistId = user.id;
    next();
  };
}

export function adminHandlers(repository: AdminRepository, resource: Resource) {
  function handle(action: 'list' | 'find' | 'create' | 'update' | 'delete'): RequestHandler {
    return async (req, res) => {
      const actor: number = res.locals.nutritionistId;
      const cursor = req.query.after === undefined || req.query.after === '0' ? 0 : identifier(req.query.after);
      const id = identifier(req.params.id);
      if ((action === 'list' && cursor === null) || (action !== 'list' && action !== 'create' && id === null)) {
        res.status(400).json({ message: 'Identificador inválido.' });
        return;
      }
      try {
        if (action === 'list') {
          const items = await repository.list(resource, actor, cursor ?? 0);
          res.json({ items, nextAfter: items.length === 100 ? items[99].id : null });
          return;
        }
        if (action === 'delete' && id !== null) {
          if (await repository.remove(resource, actor, id)) res.status(204).end();
          else res.status(404).json({ message: 'Registo não encontrado.' });
          return;
        }
        if (action === 'find' && id !== null) {
          const item = await repository.find(resource, actor, id);
          if (item) res.json({ item });
          else res.status(404).json({ message: 'Registo não encontrado.' });
          return;
        }
        const status = req.body?.status;
        const statusOnly = resource === 'appointments' && action === 'update' &&
          req.body && Object.keys(req.body).length === 1 &&
          (status === 'PENDING' || status === 'CONFIRMED' || status === 'CANCELLED' || status === 'COMPLETED');
        const fields = statusOnly ? { status } : parseFields(resource, req.body);
        if (!fields) {
          res.status(400).json({ message: 'Revê os campos do registo.' });
          return;
        }
        const item = await repository.save(resource, actor, action === 'create' ? null : id, fields);
        if (item) res.status(action === 'create' ? 201 : 200).json({ item });
        else res.status(404).json({ message: 'Registo não encontrado.' });
      } catch (error) {
        if (!(error instanceof AdminConflict)) throw error;
        res.status(409).json({ message: error.message });
      }
    };
  }
  return { list: handle('list'), find: handle('find'), create: handle('create'), update: handle('update'), remove: handle('delete') };
}
