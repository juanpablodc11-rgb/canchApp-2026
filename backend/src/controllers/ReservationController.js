import { ReservationService } from '../services/ReservationService.js';

const service = new ReservationService();
export class ReservationController {
  async list(req, res, next) {
    try {
      const userId = req.query.userId;
      if (!userId) return res.status(400).json({ message: 'El parámetro userId es obligatorio en esta versión inicial.' });
      res.json({ data: await service.listForUser(userId) });
    } catch (error) { next(error); }
  }
  async create(req, res, next) {
    try {
      const { userId, courtId, startAt, endAt } = req.body;
      if (!userId || !courtId || !startAt || !endAt) {
        return res.status(400).json({ message: 'Todos los datos de la reserva son obligatorios.' });
      }
      res.status(201).json({ data: await service.create({ userId, courtId, startAt, endAt }) });
    } catch (error) { next(error); }
  }
}
