import { BaseService } from './BaseService.js';
import { OpenMatch } from '../models/OpenMatch.js';
import { ConflictError, NotFoundError } from '../errors/AppError.js';

/**
 * Partidos abiertos / bolsa de jugadores (HU-13, RF5).
 */
export class MatchService extends BaseService {
  static SELECT = `SELECT m.id, m.club_id AS "clubId", cl.name AS "clubName", cl.address, m.sport,
      m.skill_level AS "skillLevel", m.starts_at AS "startsAt", m.required_players AS "requiredPlayers",
      m.created_by AS "createdBy",
      (SELECT COUNT(*) FROM match_players mp WHERE mp.match_id = m.id) AS "joinedPlayers",
      EXISTS (SELECT 1 FROM match_players mp WHERE mp.match_id = m.id AND mp.user_id = $1) AS "joinedByMe"
    FROM open_matches m JOIN clubs cl ON cl.id = m.club_id`;

  /** Lista los partidos que aún no han empezado (CA-13.2). */
  async listUpcoming(userId = null) {
    const result = await this.query(
      `${MatchService.SELECT} WHERE m.starts_at > NOW() ORDER BY m.starts_at`,
      [userId ?? 0]
    );
    return result.rows.map(row => new OpenMatch(row));
  }

  async findById(matchId, userId = null, client = this.db) {
    const result = await this.query(`${MatchService.SELECT} WHERE m.id = $2`, [userId ?? 0, Number(matchId) || 0], client);
    if (!result.rowCount) throw new NotFoundError('El partido no existe.');
    return new OpenMatch(result.rows[0]);
  }

  /** CA-13.1, CA-13.3 y CA-13.4. El bloqueo FOR UPDATE evita sobrecupo con uniones simultáneas. */
  async join(userId, matchId) {
    return this.withTransaction(async client => {
      const locked = await this.query('SELECT id, starts_at FROM open_matches WHERE id = $1 FOR UPDATE', [Number(matchId) || 0], client);
      if (!locked.rowCount) throw new NotFoundError('El partido no existe.');

      const match = await this.findById(matchId, userId, client);
      if (match.joinedByMe) throw new ConflictError('Ya estás unido a este partido');
      if (match.startsAt <= new Date()) throw new ConflictError('Este partido ya comenzó.');
      if (match.isFull()) throw new ConflictError('El partido está completo');

      await this.query('INSERT INTO match_players (match_id, user_id) VALUES ($1, $2)', [match.id, userId], client);
      const updated = await this.findById(match.id, userId, client);
      if (updated.isFull()) await this.query(`UPDATE open_matches SET status = 'completo' WHERE id = $1`, [match.id], client);
      return updated;
    });
  }
}
