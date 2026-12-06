import { Router } from 'express';
import { ReservationController } from '../controllers/ReservationController.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();
const controller = new ReservationController();

router.use(requireAuth);
router.get('/', controller.handle('list'));
router.post('/', controller.handle('create'));
router.patch('/:id/cancel', controller.handle('cancel'));

export default router;
