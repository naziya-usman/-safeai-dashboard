const compactFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat('en-US');

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  timeZone: 'UTC',
});

export function formatCompact(value) {
  return compactFormatter.format(value ?? 0);
}

export function formatNumber(value) {
  return numberFormatter.format(value ?? 0);
}

export function formatCurrency(value) {
  return currencyFormatter.format(value ?? 0);
}

export function formatShortDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : shortDateFormatter.format(date);
}
