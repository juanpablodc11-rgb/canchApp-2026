import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { UnauthorizedError } from '../errors/AppError.js';

/**
 * Emisión y verificación de tokens.
 *  - JWT de sesión (firmado con JWT_SECRET, vence en 2 horas).
 *  - Tokens aleatorios de un solo uso (recuperación de contraseña, llave biométrica):
 *    solo se guarda su hash SHA-256 en la base de datos.
 */
export class TokenService {
  static SESSION_EXPIRATION = '2h';

  static #secret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('Falta la variable JWT_SECRET en backend/.env');
    return secret;
  }

  static signSession(user) {
    return jwt.sign({ sub: String(user.id), role: user.role }, TokenService.#secret(), {
      expiresIn: TokenService.SESSION_EXPIRATION
    });
  }

  static verifySession(token) {
    try {
      const payload = jwt.verify(token, TokenService.#secret());
      return { id: Number(payload.sub), role: payload.role };
    } catch {
      throw new UnauthorizedError('Tu sesión expiró o no es válida. Inicia sesión nuevamente.');
    }
  }

  static randomToken(bytes = 32) {
    return crypto.randomBytes(bytes).toString('hex');
  }

  static hash(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
  }

  /** Comparación en tiempo constante de un valor contra un hash guardado. */
  static matchesHash(value, storedHash) {
    if (!storedHash) return false;
    const a = Buffer.from(TokenService.hash(value));
    const b = Buffer.from(storedHash);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
}
