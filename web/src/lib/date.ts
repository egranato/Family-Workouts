const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function ordinal(day: number): string {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

// Formats a "YYYY-MM-DD" date as e.g. "Tuesday July 4th" — parsed as local
// calendar values (not a UTC Date) so it never shifts a day off in negative
// UTC-offset timezones. Appends the year when it isn't the current one.
export function formatFriendlyDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const friendly = `${WEEKDAYS[date.getDay()]} ${MONTHS[date.getMonth()]} ${ordinal(day)}`;
  return year === new Date().getFullYear() ? friendly : `${friendly}, ${year}`;
}
