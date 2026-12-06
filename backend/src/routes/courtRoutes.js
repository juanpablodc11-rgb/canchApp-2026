import { Router } from 'express';
import { CourtController } from '../controllers/CourtController.js';

const router = Router();
const controller = new CourtController();

router.get('/', controller.handle('list'));
router.get('/:id', controller.handle('show'));
router.get('/:id/availability', controller.handle('availability'));

export default router;
