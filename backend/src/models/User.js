import { BaseModel } from './BaseModel.js';

/**
 * Usuario de CanchApp (deportista o administrador de club).
 *
 * Encapsulamiento: el hash de la contraseña y la llave biométrica se guardan
 * en campos privados (#) y nunca salen en toJSON(), por lo que no pueden
 * enviarse por error al frontend.
 */
export class User extends BaseModel {
  static ROLES = Object.freeze({ PLAYER: 'deportista', CLUB_ADMIN: 'admin_club' });
  static MAX_FAILED_ATTEMPTS = 5;
  static LOCK_MINUTES = 15;

  #passwordHash;
  #biometricKeyHash;

  constructor({
    id, fullName, email, role = User.ROLES.PLAYER, createdAt = null,
    passwordHash = null, googleId = null, failedLoginAttempts = 0,
    lockedUntil = null, biometricKeyHash = null
  }) {
    super(id);
    this.fullName = fullName;
    this.email = email;
    this.role = role;
    this.createdAt = createdAt;
    this.googleId = googleId;
    this.failedLoginAttempts = Number(failedLoginAttempts ?? 0);
    this.lockedUntil = lockedUntil ? new Date(lockedUntil) : null;
    this.#passwordHash = passwordHash;
    this.#biometricKeyHash = biometricKeyHash;
  }

  get passwordHash() {
    return this.#passwordHash;
  }

  get biometricKeyHash() {
    return this.#biometricKeyHash;
  }

  hasPassword() {
    return Boolean(this.#passwordHash);
  }

  hasBiometricEnabled() {
    return Boolean(this.#biometricKeyHash);
  }

  isClubAdmin() {
    return this.role === User.ROLES.CLUB_ADMIN;
  }

  isLocked(now = new Date()) {
    return Boolean(this.lockedUntil && this.lockedUntil > now);
  }

  /** Indica si el siguiente intento fallido debe bloquear la cuenta. */
  reachesLockWith(nextFailedAttempts) {
    return nextFailedAttempts >= User.MAX_FAILED_ATTEMPTS;
  }

  toJSON() {
    return {
      id: this.id,
      fullName: this.fullName,
      email: this.email,
      role: this.role,
      createdAt: this.createdAt,
      biometricEnabled: this.hasBiometricEnabled(),
      googleLinked: Boolean(this.googleId)
    };
  }
}
