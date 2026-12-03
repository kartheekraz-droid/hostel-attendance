let displayTimeZone = 'Asia/Kolkata';

/** Called with the server's configured timezone so all times show in hostel time. */
export function setDisplayTimeZone(tz: string): void {
  displayTimeZone = tz;
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: displayTimeZone, day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { timeZone: displayTimeZone, hour: 'numeric', minute: '2-digit' });
}

/** "2026-12-03" -> "Thu, 03 Dec 2026" (date-only strings are not shifted by timezones) */
export function fmtDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(sec).padStart(2, '0')}s`;
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export function yearLabel(year: number): string {
  const suffix = year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th';
  return `${year}${suffix} Year`;
}

/** Today's date (YYYY-MM-DD) in the hostel timezone. */
export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: displayTimeZone }).format(new Date());
}
