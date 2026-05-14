export type DateRange = {
  start: string;
  end: string;
  days: number;
};

const datePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !datePattern.test(value)) return false;
  return formatDate(parseDate(value)) === value;
}

export function resolveDateRange(searchParams: {
  start?: string | string[];
  end?: string | string[];
  days?: string | string[];
}): DateRange {
  const startParam = single(searchParams.start);
  const endParam = single(searchParams.end);
  const daysParam = single(searchParams.days);
  const today = new Date();
  const end = formatDate(
    new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))
  );

  if (isValidDate(startParam) && isValidDate(endParam)) {
    const startDate = parseDate(startParam);
    const endDate = parseDate(endParam);
    if (startDate <= endDate) {
      return {
        start: startParam,
        end: endParam,
        days:
          Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1,
      };
    }
  }

  const days = Math.min(Math.max(Number(daysParam || 14) || 14, 1), 90);
  return {
    start: formatDate(addDays(parseDate(end), -(days - 1))),
    end,
    days,
  };
}

export function dateRangeLabel(range: DateRange) {
  return `${range.start} to ${range.end}`;
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
