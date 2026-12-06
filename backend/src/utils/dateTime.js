/**
 * Utilidades de fecha y hora en la zona horaria de Bogotá.
 * Colombia usa UTC-05:00 todo el año (no tiene horario de verano),
 * por eso el desplazamiento puede ser fijo.
 */
export const BOGOTA_OFFSET = '-05:00';
const OFFSET_MS = 5 * 60 * 60 * 1000;

/** Devuelve la fecha actual de Bogotá en formato AAAA-MM-DD. */
export function todayInBogota(now = new Date()) {
  return new Date(now.getTime() - OFFSET_MS).toISOString().slice(0, 10);
}

/** Construye un Date para una fecha (AAAA-MM-DD) y hora (HH:MM) de Bogotá. */
export function bogotaDateTime(date, time) {
  return new Date(`${date}T${time.slice(0, 5)}:00${BOGOTA_OFFSET}`);
}

/** Valida el formato AAAA-MM-DD y que sea una fecha real del calendario. */
export function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Convierte "HH:MM" o "HH:MM:SS" en minutos desde la medianoche. */
export function timeToMinutes(time) {
  const [hours, minutes] = String(time).split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}
