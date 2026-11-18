const businessZone = 'Europe/Lisbon';

function localParts(value: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: businessZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(value);
  return Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
}

export function isAvailabilityWindowAllowed(startsAt: Date, endsAt: Date) {
  const start = localParts(startsAt);
  const end = localParts(endsAt);
  const startMinutes = Number(start.hour) * 60 + Number(start.minute);
  const endMinutes = Number(end.hour) * 60 + Number(end.minute);
  const overlapsLunch = startMinutes < 14 * 60 && endMinutes > 12 * 60 + 30;
  return start.year === end.year && start.month === end.month && start.day === end.day &&
    startMinutes >= 9 * 60 && endMinutes <= 18 * 60 &&
    !overlapsLunch && startMinutes % 30 === 0 && endMinutes % 30 === 0 &&
    start.second === '00' && end.second === '00' && startsAt < endsAt && startsAt.getTime() > Date.now();
}

export function isAppointmentStartAllowed(scheduledAt: Date) {
  const local = localParts(scheduledAt);
  const minutes = Number(local.hour) * 60 + Number(local.minute);
  const overlapsLunch = minutes < 14 * 60 && minutes + 60 > 12 * 60 + 30;
  return minutes >= 9 * 60 && minutes <= 17 * 60 && !overlapsLunch && local.second === '00';
}
