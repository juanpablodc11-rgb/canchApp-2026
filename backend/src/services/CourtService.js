import { BaseService } from './BaseService.js';
import { Court } from '../models/Court.js';
import { Validator } from '../utils/Validator.js';
import { bogotaDateTime, isValidDateString, todayInBogota } from '../utils/dateTime.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/AppError.js';

/**
 * Canchas: catálogo (HU-07, HU-08), disponibilidad (HU-10) y
 * registro / actualización por el administrador del club (HU-15).
 */
export class CourtService extends BaseService {
  static COLUMNS = `c.id, c.club_id AS "clubId", c.name, c.sport,
    c.price_per_hour AS "pricePerHour", c.open_time AS "openTime", c.close_time AS "closeTime",
    c.is_active AS "isActive", cl.name AS "clubName", cl.address, cl.neighborhood, cl.city`;

  static SEARCH_MESSAGE = 'La búsqueda debe tener entre 2 y 50 caracteres';

  /** CA-08.1: el texto de búsqueda acepta entre 2 y 50 caracteres (vacío = sin filtro). */
  static validateSearch(search) {
    const text = String(search ?? '').trim();
    if (text && (text.length < 2 || text.length > 50)) {
      throw new ValidationError(CourtService.SEARCH_MESSAGE, { search: CourtService.SEARCH_MESSAGE });
    }
    return text;
  }

  async list({ search = '', sport = '' } = {}) {
    const text = CourtService.validateSearch(search);
    const result = await this.query(
      `SELECT ${CourtService.COLUMNS}
       FROM courts c JOIN clubs cl ON cl.id = c.club_id
       WHERE c.is_active = TRUE
         AND ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR cl.name ILIKE '%' || $1 || '%'
              OR cl.neighborhood ILIKE '%' || $1 || '%' OR cl.city ILIKE '%' || $1 || '%'
              OR cl.address ILIKE '%' || $1 || '%')
         AND ($2 = '' OR c.sport = $2)
       ORDER BY cl.name, c.name`,
      [text, String(sport ?? '').trim()]
    );
    return result.rows.map(row => new Court(row));
  }

  async findById(id, client = this.db) {
    const result = await this.query(
      `SELECT ${CourtService.COLUMNS} FROM courts c JOIN clubs cl ON cl.id = c.club_id WHERE c.id = $1`,
      [Number(id) || 0],
      client
    );
    if (!result.rowCount) throw new NotFoundError('La cancha no existe o no está disponible.');
    return new Court(result.rows[0]);
  }

  /**
   * HU-10 / CA-10.1 y CA-10.2: franjas de una fecha con su disponibilidad.
   * Una franja no está disponible si ya tiene reserva activa o si ya pasó.
   */
  async availability(courtId, date) {
    if (!isValidDateString(date)) {
      throw new ValidationError('La fecha es obligatoria', { date: 'Selecciona una fecha válida' });
    }
    if (date < todayInBogota()) {
      throw new ValidationError('No se permiten fechas pasadas', { date: 'No se permiten fechas pasadas' });
    }
    const court = await this.findById(courtId);
    if (!court.isActive) throw new NotFoundError('La cancha no existe o no está disponible.');

    const dayStart = bogotaDateTime(date, '00:00');
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const booked = await this.query(
      `SELECT start_at FROM reservations
       WHERE court_id = $1 AND status IN ('pendiente','confirmada') AND start_at >= $2 AND start_at < $3`,
      [court.id, dayStart, dayEnd]
    );
    const bookedStarts = new Set(booked.rows.map(row => new Date(row.start_at).getTime()));
    const now = Date.now();

    const slots = court.dailySlots().map(slot => {
      const startAt = bogotaDateTime(date, slot.start);
      const isBooked = bookedStarts.has(startAt.getTime());
      const isPast = startAt.getTime() <= now;
      return {
        ...slot,
        startAt,
        available: !isBooked && !isPast,
        reason: isBooked ? 'ocupada' : isPast ? 'pasada' : null
      };
    });
    return { court, date, slots };
  }

  // ------------------------------------------------------------------
  // Administración del club (HU-15)
  // ------------------------------------------------------------------

  static validateCourtData(data) {
    return new Validator(data)
      .required('name', 'sport', 'clubId', 'openTime', 'closeTime', 'pricePerHour')
      .length('name', 3, 100, 'El nombre debe tener entre 3 y 100 caracteres')
      .oneOf('sport', Court.SPORTS, 'Selecciona una disciplina válida')
      .pattern('openTime', /^([01]\d|2[0-3]):[0-5]\d$/, 'Ingresa una hora válida (HH:MM)')
      .pattern('closeTime', /^([01]\d|2[0-3]):[0-5]\d$/, 'Ingresa una hora válida (HH:MM)')
      .custom('closeTime', value => !data.openTime || value > String(data.openTime).trim(), 'La hora de cierre debe ser posterior a la de apertura')
      .positiveNumber('pricePerHour', 'La tarifa debe ser un número mayor que cero')
      .throwIfInvalid();
  }

  async #assertClubOwner(clubId, adminId, client = this.db) {
    const club = await this.query('SELECT id, created_by FROM clubs WHERE id = $1', [Number(clubId) || 0], client);
    if (!club.rowCount) throw new ValidationError('Revisa los datos ingresados.', { clubId: 'Selecciona una sede válida' });
    if (Number(club.rows[0].created_by) !== Number(adminId)) throw new ForbiddenError('Solo puedes administrar las canchas de tus sedes.');
  }

  async listForAdmin(adminId) {
    const result = await this.query(
      `SELECT ${CourtService.COLUMNS}
       FROM courts c JOIN clubs cl ON cl.id = c.club_id
       WHERE cl.created_by = $1 ORDER BY cl.name, c.name`,
      [adminId]
    );
    return result.rows.map(row => new Court(row));
  }

  #translateDbError(error) {
    if (error.code === '23505') {
      return new ConflictError('Ya existe una cancha con ese nombre en esta sede');
    }
    return error;
  }

  /** CA-15.1 a CA-15.5 */
  async create(adminId, data) {
    CourtService.validateCourtData(data);
    await this.#assertClubOwner(data.clubId, adminId);
    try {
      const inserted = await this.query(
        `INSERT INTO courts (club_id, name, sport, price_per_hour, open_time, close_time)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [Number(data.clubId), data.name.trim(), data.sport, Number(data.pricePerHour), data.openTime, data.closeTime]
      );
      return this.findById(inserted.rows[0].id);
    } catch (error) {
      throw this.#translateDbError(error);
    }
  }

  /** RF8: actualizar horarios, tarifas y estado de una cancha propia. */
  async update(adminId, courtId, data) {
    const current = await this.findById(courtId);
    await this.#assertClubOwner(current.clubId, adminId);
    const merged = {
      name: data.name ?? current.name,
      sport: data.sport ?? current.sport,
      clubId: current.clubId,
      openTime: data.openTime ?? current.openTime,
      closeTime: data.closeTime ?? current.closeTime,
      pricePerHour: data.pricePerHour ?? current.pricePerHour
    };
    CourtService.validateCourtData(merged);
    const isActive = typeof data.isActive === 'boolean' ? data.isActive : current.isActive;
    try {
      await this.query(
        `UPDATE courts SET name = $2, sport = $3, price_per_hour = $4, open_time = $5, close_time = $6, is_active = $7
         WHERE id = $1`,
        [current.id, merged.name.trim(), merged.sport, Number(merged.pricePerHour), merged.openTime, merged.closeTime, isActive]
      );
    } catch (error) {
      throw this.#translateDbError(error);
    }
    return this.findById(current.id);
  }
}
