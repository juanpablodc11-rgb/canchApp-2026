import { Router } from 'express';
import { AuthController } from '../controllers/AuthController.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();
const controller = new AuthController();

router.post('/register', controller.handle('register'));
router.post('/login', controller.handle('login'));
router.post('/google', controller.handle('google'));
router.post('/biometric', controller.handle('biometricLogin'));
router.post('/forgot-password', controller.handle('forgotPassword'));
router.post('/reset-password', controller.handle('resetPassword'));
router.get('/me', requireAuth, controller.handle('me'));
router.post('/biometric/enable', requireAuth, controller.handle('enableBiometric'));
router.delete('/biometric', requireAuth, controller.handle('disableBiometric'));

export default router;
