import { Router } from 'express';
import { AdminController } from '../controllers/AdminController.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { User } from '../models/User.js';

const router = Router();
const controller = new AdminController();

router.use(requireAuth, requireRole(User.ROLES.CLUB_ADMIN));
router.get('/clubs', controller.handle('listClubs'));
router.get('/courts', controller.handle('listCourts'));
router.post('/courts', controller.handle('createCourt'));
router.put('/courts/:id', controller.handle('updateCourt'));
router.get('/tournaments', controller.handle('listTournaments'));
router.post('/tournaments', controller.handle('createTournament'));
router.get('/reservations', controller.handle('listReservations'));
router.patch('/reservations/:id/payment', controller.handle('registerPayment'));

export default router;
