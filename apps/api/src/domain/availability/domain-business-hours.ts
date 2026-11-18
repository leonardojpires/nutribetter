const openingTime = 9 * 60;
const closingTime = 18 * 60;
const lunchStart = 12 * 60 + 30;
const lunchEnd = 14 * 60;
const appointmentDuration = 60;

// Convert UTC instants using Lisbon's offset on the appointment date.
const lisbonTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Lisbon',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function localTime(value: Date) {
  const parts = lisbonTime.formatToParts(value);
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return {
    date: `${year}-${month}-${day}`,
    minutes: Number(hour) * 60 + Number(minute),
    second: Number(second),
  };
}

// An interval may touch the lunch break at either boundary.
function fitsBusinessHours(start: number, end: number) {
  return start >= openingTime && end <= closingTime &&
    (end <= lunchStart || start >= lunchEnd);
}

export function isAvailabilityWindowAllowed(startsAt: Date, endsAt: Date) {
  // Availability must be a future interval within a single local day.
  if (startsAt >= endsAt || startsAt.getTime() <= Date.now()) return false;

  const start = localTime(startsAt);
  const end = localTime(endsAt);
  if (start.date !== end.date || !fitsBusinessHours(start.minutes, end.minutes)) return false;

  // The calendar offers availability in half-hour increments.
  return start.minutes % 30 === 0 && end.minutes % 30 === 0 &&
    start.second === 0 && end.second === 0;
}

export function isAppointmentStartAllowed(scheduledAt: Date) {
  // Check the full appointment duration against opening hours and lunch.
  const start = localTime(scheduledAt);
  return start.second === 0 && fitsBusinessHours(start.minutes, start.minutes + appointmentDuration);
}
