import { BaseController } from './BaseController.js';
import { TournamentService } from '../services/TournamentService.js';

export class TournamentController extends BaseController {
  constructor(service = new TournamentService()) {
    super();
    this.service = service;
  }

  async list(req, res) {
    this.ok(res, await this.service.listUpcoming(req.user?.id));
  }

  async register(req, res) {
    const tournament = await this.service.register(req.user.id, req.params.id);
    res.json({ data: tournament, message: '¡Inscripción realizada!' });
  }
}
