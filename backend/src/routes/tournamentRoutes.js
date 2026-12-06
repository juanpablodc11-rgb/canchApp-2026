import { Router } from 'express';
import { TournamentController } from '../controllers/TournamentController.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.js';

const router = Router();
const controller = new TournamentController();

router.get('/', optionalAuth, controller.handle('list'));
router.post('/:id/register', requireAuth, controller.handle('register'));

export default router;
