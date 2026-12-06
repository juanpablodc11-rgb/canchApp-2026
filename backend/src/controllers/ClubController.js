import { BaseController } from './BaseController.js';
import { ClubService } from '../services/ClubService.js';

export class ClubController extends BaseController {
  constructor(service = new ClubService()) {
    super();
    this.service = service;
  }

  async explore(req, res) {
    const { search = '', sport = '', lat, lng } = req.query;
    this.ok(res, await this.service.explore({ search, sport, lat, lng }));
  }
}
