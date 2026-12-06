import { BaseController } from './BaseController.js';
import { MatchService } from '../services/MatchService.js';

export class MatchController extends BaseController {
  constructor(service = new MatchService()) {
    super();
    this.service = service;
  }

  async list(req, res) {
    this.ok(res, await this.service.listUpcoming(req.user?.id));
  }

  async join(req, res) {
    const match = await this.service.join(req.user.id, req.params.id);
    res.json({ data: match, message: '¡Te uniste al partido!' });
  }
}
