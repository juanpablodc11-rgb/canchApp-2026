import { Router } from 'express';
import { CourtController } from '../controllers/CourtController.js';
const router = Router();
const controller = new CourtController();
router.get('/', controller.list.bind(controller));
export default router;
