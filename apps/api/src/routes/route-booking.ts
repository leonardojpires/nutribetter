import { Router } from 'express';
import type { BookingRepository } from '../application/application-booking.js';
import { bookingHandlers } from '../presentation/http/presentation-booking.js';
import type { UserRepository } from '../domain/users/domain-users.js';

export function createBookingRouter(repository: BookingRepository, origin: string, users: UserRepository, secret: string) {
  const router = Router();
  // Keep the URL mapping separate from the booking handlers.
  const handlers = bookingHandlers(repository, origin, users, secret);
  router.use(handlers.protect);
  router.get('/availability', handlers.availability);
  router.post('/', handlers.reserve);
  return router;
}
