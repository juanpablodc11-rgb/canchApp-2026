import { BaseService } from './BaseService.js';
import { NotificationService } from './NotificationService.js';
import { Tournament } from '../models/Tournament.js';
import { Court } from '../models/Court.js';
import { Notification } from '../models/Notification.js';
import { Validator } from '../utils/Validator.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/AppError.js';
import { BOGOTA_OFFSET } from '../utils/dateTime.js';

/**
 * Torneos: listado e inscripción (HU-14) y creación por el club (HU-16).
 */
export class TournamentService extends BaseService {
  static SELECT = `SELECT t.id, t.club_id AS "clubId", cl.name AS "clubName", cl.address, t.created_by AS "createdBy",
      t.name, t.sport, t.prize, t.starts_at AS "startsAt", t.capacity,
      (SELECT COUNT(*) FROM tournament_registrations tr WHERE tr.tournament_id = t.id) AS "registeredCount",
      EXISTS (SELECT 1 FROM tournament_registrations tr WHERE tr.tournament_id = t.id AND tr.user_id = $1) AS "registeredByMe"
    FROM tournaments t JOIN clubs cl ON cl.id = t.club_id`;

  constructor(db, notifications = new NotificationService(db)) {
    super(db);
    this.notifications = notifications;
  }

  async listUpcoming(userId = null) {
    const result = await this.query(`${TournamentService.SELECT} WHERE t.starts_at > NOW() ORDER BY t.starts_at`, [userId ?? 0]);
    return result.rows.map(row => new Tournament(row));
  }

  async findById(id, userId = null, client = this.db) {
    const result = await this.query(`${TournamentService.SELECT} WHERE t.id = $2`, [userId ?? 0, Number(id) || 0], client);
    if (!result.rowCount) throw new NotFoundError('El torneo no existe.');
    return new Tournament(result.rows[0]);
  }

  /** CA-14.3 y CA-14.4. */
  async register(userId, tournamentId) {
    return this.withTransaction(async client => {
      const locked = await this.query('SELECT id FROM tournaments WHERE id = $1 FOR UPDATE', [Number(tournamentId) || 0], client);
      if (!locked.rowCount) throw new NotFoundError('El torneo no existe.');

      const tournament = await this.findById(tournamentId, userId, client);
      if (tournament.registeredByMe) throw new ConflictError('Ya estás inscrito en este torneo');
      if (tournament.startsAt <= new Date()) throw new ConflictError('Las inscripciones de este torneo ya cerraron.');
      if (tournament.isFull()) throw new ConflictError('No quedan cupos en este torneo');

      await this.query('INSERT INTO tournament_registrations (tournament_id, user_id) VALUES ($1, $2)', [tournament.id, userId], client);
      const date = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long' }).format(tournament.startsAt);
      await this.notifications.notify({
        userId, type: Notification.TYPES.TOURNAMENT_REMINDER,
        title: tournament.name,
        message: `Quedaste inscrito. El torneo es el ${date} en ${tournament.clubName}.`
      }, client);
      return this.findById(tournament.id, userId, client);
    });
  }

  /** HU-16: CA-16.1 y CA-16.2. `startsAt` llega como AAAA-MM-DDTHH:MM (hora de Bogotá). */
  async create(adminId, data) {
    new Validator(data)
      .required('name', 'sport', 'startsAt', 'clubId', 'prize', 'capacity')
      .length('name', 3, 120, 'El nombre debe tener entre 3 y 120 caracteres')
      .oneOf('sport', Court.SPORTS, 'Selecciona una disciplina válida')
      .pattern('startsAt', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Ingresa una fecha y hora válidas')
      .custom('prize', value => Number.isFinite(Number(value)) && Number(value) >= 0, 'El premio debe ser un número igual o mayor que cero')
      .integerBetween('capacity', Tournament.MIN_CAPACITY, Tournament.MAX_CAPACITY, 'Los cupos deben ser un número entero entre 2 y 64')
      .throwIfInvalid();

    const startsAt = new Date(`${data.startsAt}:00${BOGOTA_OFFSET}`);
    if (Number.isNaN(startsAt.getTime())) throw new ValidationError('Revisa los datos ingresados.', { startsAt: 'Ingresa una fecha y hora válidas' });
    if (startsAt <= new Date()) throw new ValidationError('Revisa los datos ingresados.', { startsAt: 'La fecha del torneo debe ser posterior a la actual' });

    const club = await this.query('SELECT created_by FROM clubs WHERE id = $1', [Number(data.clubId) || 0]);
    if (!club.rowCount) throw new ValidationError('Revisa los datos ingresados.', { clubId: 'Selecciona una sede válida' });
    if (Number(club.rows[0].created_by) !== Number(adminId)) throw new ForbiddenError('Solo puedes crear torneos en tus sedes.');

    const inserted = await this.query(
      `INSERT INTO tournaments (club_id, created_by, name, sport, prize, starts_at, capacity)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [Number(data.clubId), adminId, data.name.trim(), data.sport, Number(data.prize), startsAt, Number(data.capacity)]
    );
    return this.findById(inserted.rows[0].id, adminId);
  }

  async listForAdmin(adminId) {
    const result = await this.query(`${TournamentService.SELECT} WHERE t.created_by = $1 ORDER BY t.starts_at DESC`, [adminId]);
    return result.rows.map(row => new Tournament(row));
  }
}
