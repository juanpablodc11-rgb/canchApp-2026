import { Router } from 'express';
import { MatchController } from '../controllers/MatchController.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.js';

const router = Router();
const controller = new MatchController();

router.get('/', optionalAuth, controller.handle('list'));
router.post('/:id/join', requireAuth, controller.handle('join'));

export default router;
