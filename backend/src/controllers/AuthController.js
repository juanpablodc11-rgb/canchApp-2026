import { BaseController } from './BaseController.js';
import { AuthService } from '../services/AuthService.js';

export class AuthController extends BaseController {
  constructor(service = new AuthService()) {
    super();
    this.service = service;
  }

  async register(req, res) {
    const { user, token, message } = await this.service.register(req.body);
    this.created(res, { user, token }, message);
  }

  async login(req, res) {
    const { user, token, message } = await this.service.login(req.body);
    res.json({ data: { user, token }, message });
  }

  async google(req, res) {
    const { user, token, message } = await this.service.loginWithGoogle(req.body);
    res.json({ data: { user, token }, message });
  }

  async biometricLogin(req, res) {
    const { user, token, message } = await this.service.loginWithBiometric(req.body);
    res.json({ data: { user, token }, message });
  }

  async enableBiometric(req, res) {
    const data = await this.service.enableBiometric(req.user.id);
    res.json({ data, message: 'Biometría activada en este dispositivo' });
  }

  async disableBiometric(req, res) {
    await this.service.disableBiometric(req.user.id);
    res.json({ data: null, message: 'Biometría desactivada' });
  }

  async forgotPassword(req, res) {
    const { message, devResetUrl } = await this.service.requestPasswordReset(req.body);
    res.json({ data: { devResetUrl }, message });
  }

  async resetPassword(req, res) {
    const { message } = await this.service.resetPassword(req.body);
    res.json({ data: null, message });
  }

  async me(req, res) {
    this.ok(res, await this.service.findById(req.user.id));
  }
}
