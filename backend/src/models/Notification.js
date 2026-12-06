import { BaseModel } from './BaseModel.js';

/**
 * Notificación del centro de notificaciones (HU-12, RF2).
 * Cada tipo tiene un nivel semántico que el frontend traduce a color e icono
 * (CA-12.1: verde para reserva confirmada, amarillo para pago pendiente).
 */
export class Notification extends BaseModel {
  static TYPES = Object.freeze({
    RESERVATION_CONFIRMED: 'reserva_confirmada',
    RESERVATION_CANCELLED: 'reserva_cancelada',
    PAYMENT_PENDING: 'pago_pendiente',
    PROMOTION: 'promocion',
    TOURNAMENT_REMINDER: 'recordatorio_torneo'
  });

  static SEVERITY = Object.freeze({
    reserva_confirmada: 'success',
    reserva_cancelada: 'danger',
    pago_pendiente: 'warning',
    promocion: 'info',
    recordatorio_torneo: 'accent'
  });

  constructor({ id, userId, type, title, message, isRead = false, createdAt }) {
    super(id);
    this.userId = Number(userId);
    this.type = type;
    this.title = title;
    this.message = message;
    this.isRead = Boolean(isRead);
    this.createdAt = new Date(createdAt);
  }

  get severity() {
    return Notification.SEVERITY[this.type] ?? 'info';
  }

  toJSON() {
    return { ...this, severity: this.severity };
  }
}
