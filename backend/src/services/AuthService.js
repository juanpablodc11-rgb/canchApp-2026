import bcrypt from 'bcryptjs';
import { BaseService } from './BaseService.js';
import { TokenService } from './TokenService.js';
import { User } from '../models/User.js';
import { Validator } from '../utils/Validator.js';
import { primaryClientUrl } from '../config/clientOrigins.js';
import {
  ConflictError, ForbiddenError, LockedError, NotFoundError, UnauthorizedError, ValidationError
} from '../errors/AppError.js';

/**
 * Lógica de autenticación y cuenta (épica E1: HU-01 a HU-05).
 *
 * Google (HU-03) y biometría (HU-04) se SIMULAN, igual que en el prototipo de
 * la Actividad 4. Ver el manual técnico para reemplazarlos por Google
 * Identity Services y WebAuthn en producción.
 */
export class AuthService extends BaseService {
  static BCRYPT_ROUNDS = 10;
  static RESET_TOKEN_MINUTES = 30;
  static INVALID_CREDENTIALS = 'Correo o contraseña incorrectos';
  static RESET_SENT = 'Te enviamos un enlace para restablecer tu contraseña';

  static USER_COLUMNS = `id, full_name AS "fullName", email, role, created_at AS "createdAt",
    password_hash AS "passwordHash", google_id AS "googleId",
    failed_login_attempts AS "failedLoginAttempts", locked_until AS "lockedUntil",
    biometric_key_hash AS "biometricKeyHash"`;

  static normalizeEmail(email) {
    return String(email ?? '').trim().toLowerCase();
  }

  async findByEmail(email, client = this.db) {
    const result = await this.query(
      `SELECT ${AuthService.USER_COLUMNS} FROM users WHERE email = $1`,
      [AuthService.normalizeEmail(email)],
      client
    );
    return result.rowCount ? new User(result.rows[0]) : null;
  }

  async findById(id, client = this.db) {
    const result = await this.query(`SELECT ${AuthService.USER_COLUMNS} FROM users WHERE id = $1`, [id], client);
    if (!result.rowCount) throw new NotFoundError('El usuario no existe.');
    return new User(result.rows[0]);
  }

  #session(user, message) {
    return { user, token: TokenService.signSession(user), message };
  }

  /** HU-01: registro de deportista (CA-01.1 a CA-01.7). */
  async register(data) {
    new Validator(data)
      .required('fullName', 'email', 'password', 'confirmPassword')
      .fullName('fullName')
      .email('email')
      .password('password')
      .matches('confirmPassword', 'password')
      .throwIfInvalid();

    const email = AuthService.normalizeEmail(data.email);
    if (await this.findByEmail(email)) {
      throw new ConflictError('Este correo ya está registrado. Inicia sesión o recupera tu contraseña');
    }

    const passwordHash = await bcrypt.hash(data.password, AuthService.BCRYPT_ROUNDS);
    try {
      const result = await this.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) RETURNING ${AuthService.USER_COLUMNS}`,
        [data.fullName.trim().replace(/\s+/g, ' '), email, passwordHash, User.ROLES.PLAYER]
      );
      return this.#session(new User(result.rows[0]), '¡Cuenta creada con éxito!');
    } catch (error) {
      if (error.code === '23505') throw new ConflictError('Este correo ya está registrado. Inicia sesión o recupera tu contraseña');
      throw error;
    }
  }

  /** HU-02: ingreso con correo y contraseña, con bloqueo tras 5 intentos (CA-02.5). */
  async login(data) {
    new Validator(data).required('email', 'password').email('email').throwIfInvalid();

    const user = await this.findByEmail(data.email);
    if (!user) throw new UnauthorizedError(AuthService.INVALID_CREDENTIALS);

    const now = new Date();
    if (user.isLocked(now)) throw this.#lockedError(user.lockedUntil);

    const valid = user.hasPassword() && await bcrypt.compare(String(data.password), user.passwordHash);
    if (!valid) {
      // Si un bloqueo anterior ya venció, el conteo vuelve a empezar.
      const previous = user.lockedUntil ? 0 : user.failedLoginAttempts;
      const attempts = previous + 1;
      if (user.reachesLockWith(attempts)) {
        const lockedUntil = new Date(now.getTime() + User.LOCK_MINUTES * 60 * 1000);
        await this.query('UPDATE users SET failed_login_attempts = $2, locked_until = $3 WHERE id = $1', [user.id, attempts, lockedUntil]);
        throw this.#lockedError(lockedUntil);
      }
      await this.query('UPDATE users SET failed_login_attempts = $2, locked_until = NULL WHERE id = $1', [user.id, attempts]);
      throw new UnauthorizedError(AuthService.INVALID_CREDENTIALS);
    }

    await this.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1', [user.id]);
    return this.#session(user, `¡Hola, ${user.fullName.split(' ')[0]}!`);
  }

  #lockedError(lockedUntil) {
    return new LockedError(
      `Superaste ${User.MAX_FAILED_ATTEMPTS} intentos fallidos. El ingreso está bloqueado durante ${User.LOCK_MINUTES} minutos.`,
      lockedUntil
    );
  }

  static simulatedAuthEnabled() {
    return process.env.ENABLE_SIMULATED_AUTH !== 'false';
  }

  /** HU-03 (simulado): continuar con Google sin duplicar usuarios (CA-03.2). */
  async loginWithGoogle(data) {
    if (!AuthService.simulatedAuthEnabled()) throw new ForbiddenError('El ingreso con Google no está habilitado en este entorno.');
    new Validator(data).required('email', 'fullName').email('email').fullName('fullName').throwIfInvalid();

    const email = AuthService.normalizeEmail(data.email);
    const googleId = `simulado-${TokenService.hash(email).slice(0, 24)}`;

    return this.withTransaction(async client => {
      const existing = await this.findByEmail(email, client);
      if (existing) {
        if (!existing.googleId) await this.query('UPDATE users SET google_id = $2 WHERE id = $1', [existing.id, googleId], client);
        return this.#session(existing, `¡Hola, ${existing.fullName.split(' ')[0]}!`);
      }
      const result = await this.query(
        `INSERT INTO users (full_name, email, google_id, role) VALUES ($1, $2, $3, $4)
         RETURNING ${AuthService.USER_COLUMNS}`,
        [data.fullName.trim().replace(/\s+/g, ' '), email, googleId, User.ROLES.PLAYER],
        client
      );
      return this.#session(new User(result.rows[0]), '¡Cuenta creada con éxito!');
    });
  }

  /** HU-04: activa la biometría en el dispositivo actual (CA-04.2). */
  async enableBiometric(userId) {
    const deviceKey = TokenService.randomToken();
    await this.query('UPDATE users SET biometric_key_hash = $2 WHERE id = $1', [userId, TokenService.hash(deviceKey)]);
    return { userId, deviceKey };
  }

  async disableBiometric(userId) {
    await this.query('UPDATE users SET biometric_key_hash = NULL WHERE id = $1', [userId]);
  }

  /** HU-04: ingreso con la llave guardada en el dispositivo tras el escaneo simulado (CA-04.1). */
  async loginWithBiometric(data) {
    new Validator(data).required('userId', 'deviceKey').throwIfInvalid();
    const result = await this.query(`SELECT ${AuthService.USER_COLUMNS} FROM users WHERE id = $1`, [Number(data.userId) || 0]);
    const user = result.rowCount ? new User(result.rows[0]) : null;
    if (!user || !TokenService.matchesHash(data.deviceKey, user.biometricKeyHash)) {
      throw new UnauthorizedError('La biometría no está activa en este dispositivo. Ingresa con tu correo y contraseña.');
    }
    if (user.isLocked()) throw this.#lockedError(user.lockedUntil);
    return this.#session(user, `¡Hola, ${user.fullName.split(' ')[0]}!`);
  }

  /**
   * HU-05: solicita el enlace de recuperación (CA-05.2, CA-05.3, CA-05.5).
   * La respuesta es la misma exista o no el correo.
   */
  async requestPasswordReset(data) {
    new Validator(data).required('email').email('email').throwIfInvalid();
    const user = await this.findByEmail(data.email);
    const response = { message: AuthService.RESET_SENT };
    if (!user) return response;

    const token = TokenService.randomToken();
    const expiresAt = new Date(Date.now() + AuthService.RESET_TOKEN_MINUTES * 60 * 1000);
    await this.query(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, TokenService.hash(token), expiresAt]
    );

    const resetUrl = `${primaryClientUrl()}/?resetToken=${token}`;
    // No hay servidor de correo configurado: en desarrollo el enlace se muestra en consola.
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[CanchApp] Enlace de recuperación para ${user.email} (vence ${expiresAt.toISOString()}): ${resetUrl}`);
      response.devResetUrl = resetUrl;
    }
    return response;
  }

  /** HU-05: guarda la nueva contraseña (CA-05.4 a CA-05.6). */
  async resetPassword(data) {
    new Validator(data)
      .required('token', 'password', 'confirmPassword')
      .password('password')
      .matches('confirmPassword', 'password')
      .throwIfInvalid();

    return this.withTransaction(async client => {
      const result = await this.query(
        `SELECT id, user_id AS "userId" FROM password_reset_tokens
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW() FOR UPDATE`,
        [TokenService.hash(data.token)],
        client
      );
      if (!result.rowCount) throw new ValidationError('El enlace de recuperación no es válido o ya venció. Solicita uno nuevo.');

      const { id, userId } = result.rows[0];
      const passwordHash = await bcrypt.hash(data.password, AuthService.BCRYPT_ROUNDS);
      await this.query(
        'UPDATE users SET password_hash = $2, failed_login_attempts = 0, locked_until = NULL WHERE id = $1',
        [userId, passwordHash],
        client
      );
      await this.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [userId], client);
      return { message: 'Contraseña actualizada', tokenId: id };
    });
  }
}
