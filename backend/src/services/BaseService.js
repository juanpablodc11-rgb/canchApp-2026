import { pool } from '../config/database.js';

/**
 * Clase base de los servicios de negocio.
 *
 * Centraliza el acceso a PostgreSQL: todas las consultas usan parámetros
 * ($1, $2, ...) para evitar inyección SQL, y withTransaction() garantiza
 * BEGIN / COMMIT / ROLLBACK en las operaciones que modifican varias tablas.
 */
export class BaseService {
  constructor(db = pool) {
    this.db = db;
  }

  query(text, params = [], client = this.db) {
    return client.query(text, params);
  }

  async withTransaction(work) {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
