import { Router } from 'express';
import { ReservationController } from '../controllers/ReservationController.js';
const router = Router();
const controller = new ReservationController();
router.get('/', controller.list.bind(controller));
router.post('/', controller.create.bind(controller));
export default router;
