import { Router } from 'express';
import { NotificationController } from '../controllers/NotificationController.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();
const controller = new NotificationController();

router.use(requireAuth);
router.get('/', controller.handle('list'));
router.patch('/read-all', controller.handle('markAllAsRead'));

export default router;
