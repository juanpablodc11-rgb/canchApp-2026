import { BaseModel } from './BaseModel.js';

/**
 * Reserva de una franja horaria en una cancha (HU-10, HU-11).
 */
export class Reservation extends BaseModel {
  static STATUS = Object.freeze({ PENDING: 'pendiente', CONFIRMED: 'confirmada', CANCELLED: 'cancelada' });
  static STATUS_LABELS = Object.freeze({
    pendiente: 'Pendiente de pago',
    confirmada: 'Confirmada',
    cancelada: 'Cancelada'
  });
  /** CA-11.3: solo se puede cancelar hasta 2 horas antes del inicio. */
  static CANCELLATION_LIMIT_HOURS = 2;

  constructor({
    id, userId, courtId, startAt, endAt, status = Reservation.STATUS.PENDING, totalPrice,
    createdAt = null, courtName = null, sport = null, clubName = null, address = null, userName = null
  }) {
    super(id);
    this.userId = userId == null ? null : Number(userId);
    this.courtId = courtId == null ? null : Number(courtId);
    this.startAt = new Date(startAt);
    this.endAt = new Date(endAt);
    this.status = status;
    this.totalPrice = totalPrice == null ? null : Number(totalPrice);
    this.createdAt = createdAt;
    this.courtName = courtName;
    this.sport = sport;
    this.clubName = clubName;
    this.address = address;
    this.userName = userName;
  }

  get statusLabel() {
    return Reservation.STATUS_LABELS[this.status] ?? this.status;
  }

  isActive() {
    return this.status !== Reservation.STATUS.CANCELLED;
  }

  canBeCancelled(now = new Date()) {
    const limit = Reservation.CANCELLATION_LIMIT_HOURS * 60 * 60 * 1000;
    return this.isActive() && this.startAt.getTime() - now.getTime() >= limit;
  }

  toJSON() {
    return { ...this, statusLabel: this.statusLabel, canCancel: this.canBeCancelled() };
  }
}
