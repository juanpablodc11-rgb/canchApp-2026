import { CourtService } from '../services/CourtService.js';

const service = new CourtService();
export class CourtController {
  async list(req, res, next) {
    try {
      res.json({ data: await service.list({ search: req.query.search ?? '', sport: req.query.sport ?? '' }) });
    } catch (error) { next(error); }
  }
}
