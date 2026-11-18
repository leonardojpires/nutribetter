import { isTrustedOrigin, type TrustedOrigins } from './presentation-cors.js';
import type { RequestHandler } from 'express';
import type { BookingService } from '../../application/application-booking.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { HttpSession } from './presentation-session.js';

const maxRangeMs = 32 * 86_400_000;

// Parse calendar dates as UTC range boundaries.
function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
}

// Only accept appointment starts on an exact minute.
function parseStart(value: unknown): Date | null {
  if (typeof value !== 'string') return null;

  const start = new Date(value);
  if (!Number.isFinite(start.getTime())) return null;

  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(start.toISOString()) ? start : null;
}

export class BookingController {
  constructor(
    private readonly repository: BookingService,
    private readonly origin: TrustedOrigins,
    private readonly users: UserRepository,
    private readonly secret: string,
  ) {}

  // Check the origin only when the request creates a booking.
  readonly protect: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'POST' && !isTrustedOrigin(req.get('origin'), this.origin)) {
      res.status(403).json({ message: 'Não foi possível concluir esta ação.' });
      return;
    }
    next();
  };

  // Limit the number of days queried in a single request.
  readonly availability: RequestHandler = async (req, res) => {
    const from = parseDate(req.query.from);
    const to = parseDate(req.query.to);

    if (!from || !to || from >= to || to.getTime() - from.getTime() > maxRangeMs) {
      res.status(400).json({ message: 'Escolhe um intervalo de datas válido.' });
      return;
    }
    res.json({ slots: await this.repository.listAvailable(from, to) });
  };

  readonly reserve: RequestHandler = async (req, res) => {
    const { nutritionistId: requestedNutritionistId, startsAt, name: guestName, email: guestEmail } = req.body ?? {};
    const nutritionistId = Number(requestedNutritionistId);
    const scheduledAt = parseStart(startsAt);

    // Use the account contact details when the visitor is signed in.
    const userId = HttpSession.userId(req.get('cookie'), this.secret);
    const user = userId === null ? null : await this.users.findById(userId);
    const name = user?.name ?? (typeof guestName === 'string' ? guestName.trim() : '');
    const email = user?.email ?? (typeof guestEmail === 'string' ? guestEmail.trim().toLowerCase() : '');

    if (!scheduledAt || !Number.isSafeInteger(nutritionistId) || nutritionistId < 1 ||
        !name || name.length > 150 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: 'Confirma o teu nome, email e horário.' });
      return;
    }
    // The repository checks again whether the slot can be reserved.
    const appointmentId = await this.repository.reserve({ nutritionistId, name, email, scheduledAt });
    if (!appointmentId) {
      res.status(409).json({ message: 'Este horário já não está disponível. Escolhe outro, por favor.' });
      return;
    }
    res.status(201).json({ appointmentId });
  };
}
