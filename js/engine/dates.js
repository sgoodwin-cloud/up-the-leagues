// Dates where the player is, written like 2026-12-23 so they sort in order.
function format(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const localDate = (now) => format(new Date(now));

export function addDays(day, count) {
  const [year, month, date] = day.split('-').map(Number);
  return format(new Date(year, month - 1, date + count));
}
