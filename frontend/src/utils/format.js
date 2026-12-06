/** Formatos de moneda, fecha y tiempo relativo en español de Colombia (hora de Bogotá). */
const TZ = 'America/Bogota';

export const money = value => `$${Number(value ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;

export const dateLong = value => new Intl.DateTimeFormat('es-CO', {
  timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'
}).format(new Date(value));

export const dateShort = value => new Intl.DateTimeFormat('es-CO', {
  timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short'
}).format(new Date(value));

export const time = value => new Intl.DateTimeFormat('es-CO', {
  timeZone: TZ, hour: 'numeric', minute: '2-digit'
}).format(new Date(value));

export const dateTime = value => `${dateShort(value)} · ${time(value)}`;

/** Fecha AAAA-MM-DD en Bogotá, desplazada `days` días desde hoy. */
export function isoDateInBogota(days = 0) {
  const now = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
}

/** Etiqueta para un día AAAA-MM-DD: "Hoy", "Mañana" o "vie 12". */
export function dayLabel(iso) {
  if (iso === isoDateInBogota(0)) return 'Hoy';
  if (iso === isoDateInBogota(1)) return 'Mañana';
  return new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', weekday: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00Z`));
}

/** CA-12.2: "Hace 5 min", "Hace 1 h", "Ayer", "Hace 3 días". */
export function relativeTime(value, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'Ahora';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  return dateShort(value);
}

export const initials = name => String(name ?? '')
  .split(' ').filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');
