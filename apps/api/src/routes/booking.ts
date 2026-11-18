import { Router } from 'express';
import type { BookingRepository } from '../application/booking.js';
import { bookingHandlers } from '../presentation/http/booking.js';

export function createBookingRouter(repository: BookingRepository, origin: string) {
  const router = Router();
  const handlers = bookingHandlers(repository, origin);
  router.use(handlers.protect);
  router.get('/availability', handlers.availability);
  router.post('/', handlers.reserve);
  return router;
}
