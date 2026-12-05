import { pool } from '../config/database.js';
import { Court } from '../models/Court.js';

export class CourtService {
  async list({ search = '', sport = '' } = {}) {
    const result = await pool.query(
      `SELECT c.id, c.club_id AS "clubId", c.name, c.sport, c.address,
              c.price_per_hour AS "pricePerHour", c.is_active AS "isActive"
       FROM courts c
       WHERE c.is_active = TRUE
         AND ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR c.address ILIKE '%' || $1 || '%')
         AND ($2 = '' OR c.sport = $2)
       ORDER BY c.name`,
      [search, sport]
    );
    return result.rows.map(row => new Court(row));
  }
}
