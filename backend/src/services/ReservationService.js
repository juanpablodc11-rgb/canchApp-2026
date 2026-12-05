import { pool } from '../config/database.js';
import { Reservation } from '../models/Reservation.js';

export class ReservationService {
  async listForUser(userId) {
    const result = await pool.query(
      `SELECT id, user_id AS "userId", court_id AS "courtId",
              start_at AS "startAt", end_at AS "endAt", status,
              total_price AS "totalPrice"
       FROM reservations WHERE user_id = $1 ORDER BY start_at DESC`,
      [userId]
    );
    return result.rows.map(row => new Reservation(row));
  }

  async create({ userId, courtId, startAt, endAt }) {
    if (new Date(endAt) <= new Date(startAt)) {
      const error = new Error('La hora final debe ser posterior a la inicial.');
      error.status = 400;
      throw error;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const court = await client.query(
        'SELECT price_per_hour FROM courts WHERE id = $1 AND is_active = TRUE',
        [courtId]
      );
      if (!court.rowCount) {
        const error = new Error('La cancha no existe o no está disponible.');
        error.status = 404;
        throw error;
      }
      const conflict = await client.query(
        `SELECT 1 FROM reservations
         WHERE court_id = $1 AND status IN ('pendiente','confirmada')
         AND tstzrange(start_at, end_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')`,
        [courtId, startAt, endAt]
      );
      if (conflict.rowCount) {
        const error = new Error('La cancha ya tiene una reserva en ese horario.');
        error.status = 409;
        throw error;
      }
      const hours = (new Date(endAt) - new Date(startAt)) / 3600000;
      const totalPrice = Number(court.rows[0].price_per_hour) * hours;
      const inserted = await client.query(
        `INSERT INTO reservations (user_id, court_id, start_at, end_at, status, total_price)
         VALUES ($1,$2,$3,$4,'confirmada',$5)
         RETURNING id, user_id AS "userId", court_id AS "courtId",
                   start_at AS "startAt", end_at AS "endAt", status,
                   total_price AS "totalPrice"`,
        [userId, courtId, startAt, endAt, totalPrice]
      );
      await client.query('COMMIT');
      return new Reservation(inserted.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
