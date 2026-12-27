export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Deterministic 12-hour AM/PM time string (e.g. "12:56 PM", "7:05 AM").
 * Works consistently across Android Hermes, iOS, Web, and Node regardless of 24h device locale.
 */
export function formatTimeAMPM(ms: number | Date = Date.now()): string {
  const d = ms instanceof Date ? ms : new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes} ${meridiem}`;
}

export function formatDateDisplay(dateOrKey: string | number | Date): string {
  let d: Date;
  if (typeof dateOrKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOrKey)) {
    const [y, m, day] = dateOrKey.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(dateOrKey);
  }
  if (Number.isNaN(d.getTime())) return String(dateOrKey);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats date + explicit 12-hour AM/PM time (e.g. "27 Dec 2026, 12:56 PM").
 */
export function formatDateTimeDisplay(ms: number): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDateDisplay(d)}, ${formatTimeAMPM(d)}`;
}

/**
 * Returns true if the event date is less than 24 hours away (requires special advance approval).
 */
export function isWithin24Hours(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  // Treat start of event day (9:00 AM IST local) as reference
  const eventTime = new Date(y, m - 1, d, 9, 0, 0).getTime();
  return eventTime - Date.now() < 24 * 60 * 60 * 1000;
}

export function generateBookingNumber(): string {
  const key = toDateKey().replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SS-${key}-${rand}`;
}

export function generateDirectSaleNumber(): string {
  const key = toDateKey().replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `EX-${key}-${rand}`;
}

export function generateIdempotencyKey(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${ts}_${rand}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '').trim();
}

export function sanitizeText(input: string, maxLength = 500): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
