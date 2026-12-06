import { BaseController } from './BaseController.js';
import { NotificationService } from '../services/NotificationService.js';

export class NotificationController extends BaseController {
  constructor(service = new NotificationService()) {
    super();
    this.service = service;
  }

  async list(req, res) {
    const [items, unread] = await Promise.all([
      this.service.listForUser(req.user.id),
      this.service.unreadCount(req.user.id)
    ]);
    res.json({ data: items, unread });
  }

  async markAllAsRead(req, res) {
    await this.service.markAllAsRead(req.user.id);
    res.json({ data: null, message: 'Notificaciones marcadas como leídas' });
  }
}
