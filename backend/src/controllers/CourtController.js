import { BaseController } from './BaseController.js';
import { CourtService } from '../services/CourtService.js';

export class CourtController extends BaseController {
  constructor(service = new CourtService()) {
    super();
    this.service = service;
  }

  async list(req, res) {
    this.ok(res, await this.service.list({ search: req.query.search ?? '', sport: req.query.sport ?? '' }));
  }

  async show(req, res) {
    this.ok(res, await this.service.findById(req.params.id));
  }

  async availability(req, res) {
    this.ok(res, await this.service.availability(req.params.id, req.query.date));
  }
}
