import { BaseModel } from './BaseModel.js';
import { timeToMinutes, minutesToTime } from '../utils/dateTime.js';

/**
 * Cancha de una sede, con su disciplina, tarifa por hora y horario de atención.
 */
export class Court extends BaseModel {
  static SLOT_MINUTES = 60;
  static SPORTS = Object.freeze([
    'Tenis', 'Pádel', 'Fútbol', 'Squash', 'Voleibol',
    'Vóley playa', 'Simulador de golf', 'Bolirana', 'Yoga', 'Ping pong'
  ]);

  constructor({
    id, clubId, name, sport, pricePerHour, openTime = '06:00', closeTime = '22:00',
    isActive = true, clubName = null, address = null, neighborhood = null, city = null
  }) {
    super(id);
    this.clubId = clubId == null ? null : Number(clubId);
    this.name = name;
    this.sport = sport;
    this.pricePerHour = Number(pricePerHour);
    this.openTime = String(openTime).slice(0, 5);
    this.closeTime = String(closeTime).slice(0, 5);
    this.isActive = isActive;
    this.clubName = clubName;
    this.address = address;
    this.neighborhood = neighborhood;
    this.city = city;
  }

  /** Franjas de una hora dentro del horario de atención: [{ start: '06:00', end: '07:00' }, ...] */
  dailySlots() {
    const slots = [];
    const close = timeToMinutes(this.closeTime);
    for (let start = timeToMinutes(this.openTime); start + Court.SLOT_MINUTES <= close; start += Court.SLOT_MINUTES) {
      slots.push({ start: minutesToTime(start), end: minutesToTime(start + Court.SLOT_MINUTES) });
    }
    return slots;
  }

  /** Valor a pagar para una reserva de la duración indicada (en horas). */
  priceFor(hours) {
    return this.pricePerHour * hours;
  }
}
