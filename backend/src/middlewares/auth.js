import { TokenService } from '../services/TokenService.js';
import { UnauthorizedError, ForbiddenError } from '../errors/AppError.js';

function readBearerToken(req) {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

/** Exige sesión iniciada. Deja en req.user = { id, role }. */
export function requireAuth(req, _res, next) {
  try {
    const token = readBearerToken(req);
    if (!token) throw new UnauthorizedError();
    req.user = TokenService.verifySession(token);
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Sesión opcional: los visitantes (HU-06) pueden consultar, y si hay sesión
 * se usa para marcar "Unido" / "Inscrito". Un token inválido se ignora.
 */
export function optionalAuth(req, _res, next) {
  const token = readBearerToken(req);
  if (token) {
    try {
      req.user = TokenService.verifySession(token);
    } catch {
      req.user = null;
    }
  }
  next();
}

/** Restringe la ruta a uno o varios roles (CA-15.4). Usar después de requireAuth. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ForbiddenError('Solo el administrador del club puede acceder a esta función.'));
    }
    next();
  };
}
