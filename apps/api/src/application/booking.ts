export interface BookingSlot {
  startsAt: string;
  endsAt: string;
}

export interface BookingRepository {
  listAvailable(from: Date, to: Date): Promise<BookingSlot[]>;
  reserve(input: { name: string; email: string; scheduledAt: Date }): Promise<number | null>;
}
