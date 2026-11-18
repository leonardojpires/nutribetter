import type { RequestHandler } from 'express';
import type { BookingRepository } from '../../application/application-booking.js';
import type { UserRepository } from '../../domain/users/domain-users.js';
import { sessionUserId } from './presentation-session.js';

function date(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
}

export function bookingHandlers(repository: BookingRepository, origin: string, users: UserRepository, secret: string) {
  const protect: RequestHandler = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'POST' && req.get('origin') !== origin) {
      res.status(403).json({ message: 'Não foi possível concluir esta ação.' });
      return;
    }
    next();
  };

  const availability: RequestHandler = async (req, res) => {
    const from = date(req.query.from);
    const to = date(req.query.to);
    if (!from || !to || from >= to || to.getTime() - from.getTime() > 32 * 86_400_000) {
      res.status(400).json({ message: 'Escolhe um intervalo de datas válido.' });
      return;
    }
    res.json({ slots: await repository.listAvailable(from, to) });
  };

  const reserve: RequestHandler = async (req, res) => {
    const nutritionistId = Number(req.body?.nutritionistId);
    const userId = sessionUserId(req.get('cookie'), secret);
    const user = userId === null ? null : await users.findById(userId);
    const name = user?.name ?? (typeof req.body?.name === 'string' ? req.body.name.trim() : '');
    const email = user?.email ?? (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '');
    const scheduledAt = typeof req.body?.startsAt === 'string' ? new Date(req.body.startsAt) : new Date(NaN);
    if (!Number.isSafeInteger(nutritionistId) || nutritionistId < 1 || !name || name.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 ||
        Number.isNaN(scheduledAt.getTime()) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(scheduledAt.toISOString())) {
      res.status(400).json({ message: 'Confirma o teu nome, email e horário.' });
      return;
    }
    const id = await repository.reserve({ nutritionistId, name, email, scheduledAt });
    if (!id) {
      res.status(409).json({ message: 'Este horário já não está disponível. Escolhe outro, por favor.' });
      return;
    }
    res.status(201).json({ appointmentId: id });
  };
  return { protect, availability, reserve };
}
