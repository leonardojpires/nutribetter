const openingTime = 9 * 60;
const closingTime = 18 * 60;
const lunchStart = 12 * 60 + 30;
const lunchEnd = 14 * 60;

// Convert UTC instants using Lisbon's offset on the appointment date.
const lisbonTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Lisbon',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function localTime(value: Date) {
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
export function fitsBusinessHours(start: number, end: number) {
  return start >= openingTime && end <= closingTime &&
    (end <= lunchStart || start >= lunchEnd);
}
