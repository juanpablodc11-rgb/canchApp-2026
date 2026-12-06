import { BaseService } from './BaseService.js';
import { Notification } from '../models/Notification.js';

/**
 * Centro de notificaciones (HU-12, RF2). Otros servicios lo usan para avisar
 * al deportista y al administrador del club (Actividad 2, criterio 3.1:
 * "notificar al administrador cuando se realice o cancele una reserva").
 */
export class NotificationService extends BaseService {
  static COLUMNS = `id, user_id AS "userId", type, title, message, is_read AS "isRead", created_at AS "createdAt"`;

  async notify({ userId, type, title, message }, client = this.db) {
    if (!Object.values(Notification.TYPES).includes(type)) {
      throw new Error(`Tipo de notificación no soportado: ${type}`);
    }
    const result = await this.query(
      `INSERT INTO notifications (user_id, type, title, message) VALUES ($1, $2, $3, $4)
       RETURNING ${NotificationService.COLUMNS}`,
      [userId, type, title, message],
      client
    );
    return new Notification(result.rows[0]);
  }

  /** CA-12.2: de la más reciente a la más antigua. */
  async listForUser(userId) {
    const result = await this.query(
      `SELECT ${NotificationService.COLUMNS} FROM notifications
       WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100`,
      [userId]
    );
    return result.rows.map(row => new Notification(row));
  }

  async unreadCount(userId) {
    const result = await this.query(
      'SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [userId]
    );
    return result.rows[0].total;
  }

  async markAllAsRead(userId) {
    await this.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [userId]);
  }
}
