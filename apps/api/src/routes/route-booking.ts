import type { TrustedOrigins } from '../presentation/http/presentation-cors.js';
import { Router } from 'express';
import type { BookingService } from '../application/application-booking.js';
import { BookingController } from '../presentation/http/presentation-booking.js';
import type { UserRepository } from '../domain/users/domain-users.js';

export function createBookingRouter(repository: BookingService, origin: TrustedOrigins, users: UserRepository, secret: string) {
  const router = Router();
  // Keep the URL mapping separate from the booking handlers.
  const handlers = new BookingController(repository, origin, users, secret);
  router.use(handlers.protect);
  router.get('/availability', handlers.availability);
  router.post('/', handlers.reserve);
  return router;
}
