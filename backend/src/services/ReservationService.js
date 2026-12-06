import { BaseService } from './BaseService.js';
import { CourtService } from './CourtService.js';
import { NotificationService } from './NotificationService.js';
import { Reservation } from '../models/Reservation.js';
import { Court } from '../models/Court.js';
import { Notification } from '../models/Notification.js';
import { Validator } from '../utils/Validator.js';
import { bogotaDateTime, isValidDateString, todayInBogota } from '../utils/dateTime.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/AppError.js';

const formatter = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
});

/**
 * Reservas (épica E3: HU-10 y HU-11).
 *
 * En esta fase solo hay pago en efectivo en la sede (Actividad 2, restricciones),
 * por eso la reserva nace "pendiente" (Pendiente de pago) y el administrador
 * la pasa a "confirmada" cuando registra el pago.
 */
export class ReservationService extends BaseService {
  static SLOT_TAKEN = 'Este horario ya fue reservado. Elige otro';

  static COLUMNS = `r.id, r.user_id AS "userId", r.court_id AS "courtId", r.start_at AS "startAt",
    r.end_at AS "endAt", r.status, r.total_price AS "totalPrice", r.created_at AS "createdAt",
    c.name AS "courtName", c.sport, cl.name AS "clubName", cl.address, u.full_name AS "userName"`;

  static FROM = `FROM reservations r
    JOIN courts c ON c.id = r.court_id
    JOIN clubs cl ON cl.id = c.club_id
    JOIN users u ON u.id = r.user_id`;

  constructor(db, courts = new CourtService(db), notifications = new NotificationService(db)) {
    super(db);
    this.courts = courts;
    this.notifications = notifications;
  }

  /** CA-11.1: reservas del deportista con su estado. */
  async listForUser(userId) {
    const result = await this.query(
      `SELECT ${ReservationService.COLUMNS} ${ReservationService.FROM}
       WHERE r.user_id = $1 ORDER BY r.start_at DESC`,
      [userId]
    );
    return result.rows.map(row => new Reservation(row));
  }

  async #findById(id, client = this.db, lock = false) {
    const result = await this.query(
      `SELECT ${ReservationService.COLUMNS}, cl.created_by AS "clubAdminId" ${ReservationService.FROM}
       WHERE r.id = $1 ${lock ? 'FOR UPDATE OF r' : ''}`,
      [Number(id) || 0],
      client
    );
    if (!result.rowCount) throw new NotFoundError('La reserva no existe.');
    const row = result.rows[0];
    return { reservation: new Reservation(row), clubAdminId: row.clubAdminId == null ? null : Number(row.clubAdminId) };
  }

  /** HU-10: CA-10.1, CA-10.2, CA-10.3 y CA-10.5. */
  async create(userId, data) {
    new Validator(data)
      .required('courtId', 'date', 'startTime')
      .custom('date', isValidDateString, 'Selecciona una fecha válida')
      .custom('date', value => value >= todayInBogota(), 'No se permiten fechas pasadas')
      .pattern('startTime', /^([01]\d|2[0-3]):[0-5]\d$/, 'Selecciona una franja horaria válida')
      .throwIfInvalid();

    return this.withTransaction(async client => {
      const court = await this.courts.findById(data.courtId, client);
      if (!court.isActive) throw new NotFoundError('La cancha no existe o no está disponible.');

      const slot = court.dailySlots().find(item => item.start === data.startTime);
      if (!slot) throw new ValidationError('La franja no está dentro del horario de atención.', { startTime: 'Selecciona una franja disponible' });

      const startAt = bogotaDateTime(data.date, slot.start);
      const endAt = new Date(startAt.getTime() + Court.SLOT_MINUTES * 60 * 1000);
      if (startAt.getTime() <= Date.now()) {
        throw new ValidationError('Esa franja ya pasó.', { startTime: 'Selecciona una franja futura' });
      }

      let inserted;
      try {
        inserted = await this.query(
          `INSERT INTO reservations (user_id, court_id, start_at, end_at, status, total_price)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [userId, court.id, startAt, endAt, Reservation.STATUS.PENDING, court.priceFor(Court.SLOT_MINUTES / 60)],
          client
        );
      } catch (error) {
        // 23P01 = violación de la restricción EXCLUDE (otra reserva tomó la franja).
        if (error.code === '23P01') throw new ConflictError(ReservationService.SLOT_TAKEN);
        throw error;
      }

      const { reservation, clubAdminId } = await this.#findById(inserted.rows[0].id, client);
      const when = formatter.format(reservation.startAt);
      await this.notifications.notify({
        userId, type: Notification.TYPES.RESERVATION_CONFIRMED,
        title: '¡Reserva confirmada!',
        message: `${reservation.courtName} · ${reservation.clubName} · ${when}`
      }, client);
      await this.notifications.notify({
        userId, type: Notification.TYPES.PAYMENT_PENDING,
        title: 'Pago pendiente',
        message: `Paga $${reservation.totalPrice.toLocaleString('es-CO')} en efectivo en la sede antes de tu partido (${when}).`
      }, client);
      if (clubAdminId && clubAdminId !== Number(userId)) {
        await this.notifications.notify({
          userId: clubAdminId, type: Notification.TYPES.RESERVATION_CONFIRMED,
          title: 'Nueva reserva en tu club',
          message: `${reservation.userName} reservó ${reservation.courtName} para ${when}.`
        }, client);
      }
      return reservation;
    });
  }

  /** HU-11: CA-11.3 y CA-11.4. */
  async cancel(userId, reservationId) {
    return this.withTransaction(async client => {
      const { reservation, clubAdminId } = await this.#findById(reservationId, client, true);
      if (reservation.userId !== Number(userId)) throw new ForbiddenError('Solo puedes cancelar tus propias reservas.');
      if (!reservation.isActive()) throw new ConflictError('La reserva ya está cancelada.');
      if (!reservation.canBeCancelled()) {
        throw new ConflictError(`Solo puedes cancelar una reserva hasta ${Reservation.CANCELLATION_LIMIT_HOURS} horas antes de su inicio.`);
      }

      await this.query(
        `UPDATE reservations SET status = $2, cancelled_at = NOW() WHERE id = $1`,
        [reservation.id, Reservation.STATUS.CANCELLED],
        client
      );
      const when = formatter.format(reservation.startAt);
      await this.notifications.notify({
        userId, type: Notification.TYPES.RESERVATION_CANCELLED,
        title: 'Reserva cancelada',
        message: `Cancelaste ${reservation.courtName} (${when}). La franja quedó disponible.`
      }, client);
      if (clubAdminId && clubAdminId !== Number(userId)) {
        await this.notifications.notify({
          userId: clubAdminId, type: Notification.TYPES.RESERVATION_CANCELLED,
          title: 'Reserva cancelada en tu club',
          message: `${reservation.userName} canceló ${reservation.courtName} (${when}).`
        }, client);
      }
      return (await this.#findById(reservation.id, client)).reservation;
    });
  }

  // ------------------------------------------------------------------
  // Administración del club
  // ------------------------------------------------------------------

  async listForClubAdmin(adminId) {
    const result = await this.query(
      `SELECT ${ReservationService.COLUMNS} ${ReservationService.FROM}
       WHERE cl.created_by = $1 ORDER BY r.start_at DESC LIMIT 200`,
      [adminId]
    );
    return result.rows.map(row => new Reservation(row));
  }

  /** El administrador registra el pago en efectivo: pendiente -> confirmada. */
  async registerPayment(adminId, reservationId) {
    return this.withTransaction(async client => {
      const { reservation, clubAdminId } = await this.#findById(reservationId, client, true);
      if (clubAdminId !== Number(adminId)) throw new ForbiddenError('Solo puedes gestionar reservas de tus sedes.');
      if (reservation.status !== Reservation.STATUS.PENDING) throw new ConflictError('La reserva no está pendiente de pago.');

      await this.query('UPDATE reservations SET status = $2 WHERE id = $1', [reservation.id, Reservation.STATUS.CONFIRMED], client);
      await this.notifications.notify({
        userId: reservation.userId, type: Notification.TYPES.RESERVATION_CONFIRMED,
        title: 'Pago registrado',
        message: `El club registró tu pago de ${reservation.courtName} (${formatter.format(reservation.startAt)}). ¡A jugar!`
      }, client);
      return (await this.#findById(reservation.id, client)).reservation;
    });
  }
}
