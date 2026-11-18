export interface BookingSlot {
  nutritionistId: number;
  nutritionistName: string;
  startsAt: string;
  endsAt: string;
}

export interface BookingRepository {
  listAvailable(from: Date, to: Date): Promise<BookingSlot[]>;
  reserve(input: { nutritionistId: number; name: string; email: string; scheduledAt: Date }): Promise<number | null>;
}
