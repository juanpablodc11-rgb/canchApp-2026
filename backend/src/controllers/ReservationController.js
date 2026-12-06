import { BaseController } from './BaseController.js';
import { ReservationService } from '../services/ReservationService.js';

/**
 * El usuario se toma del token de sesión (req.user), no de la URL ni del cuerpo,
 * para que nadie pueda reservar o consultar a nombre de otra persona.
 */
export class ReservationController extends BaseController {
  constructor(service = new ReservationService()) {
    super();
    this.service = service;
  }

  async list(req, res) {
    this.ok(res, await this.service.listForUser(req.user.id));
  }

  async create(req, res) {
    const { courtId, date, startTime } = req.body ?? {};
    const reservation = await this.service.create(req.user.id, { courtId, date, startTime });
    this.created(res, reservation, '¡Reserva confirmada!');
  }

  async cancel(req, res) {
    const reservation = await this.service.cancel(req.user.id, req.params.id);
    res.json({ data: reservation, message: 'Reserva cancelada' });
  }
}
