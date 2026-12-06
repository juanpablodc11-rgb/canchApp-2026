import { Router } from 'express';
import { ClubController } from '../controllers/ClubController.js';

const router = Router();
const controller = new ClubController();

router.get('/', controller.handle('explore'));

export default router;
