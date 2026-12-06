/**
 * Jerarquía de errores de la aplicación.
 *
 * AppError es la clase base (abstracción): todo error de negocio tiene un
 * mensaje para el usuario y un código HTTP. Las subclases (herencia) fijan
 * el código adecuado, y el middleware de errores de app.js las trata de forma
 * polimórfica: solo necesita leer `status` y `toJSON()`.
 */
export class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }

  toJSON() {
    return { message: this.message };
  }
}

/** 400 - Datos inválidos. `fields` asocia cada campo con su mensaje. */
export class ValidationError extends AppError {
  constructor(message = 'Revisa los datos ingresados.', fields = {}) {
    super(message, 400);
    this.fields = fields;
  }

  toJSON() {
    return { message: this.message, fields: this.fields };
  }
}

/** 401 - No autenticado o credenciales incorrectas. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Debes iniciar sesión para continuar.') {
    super(message, 401);
  }
}

/** 403 - Autenticado pero sin permiso (por ejemplo, deportista en el panel del club). */
export class ForbiddenError extends AppError {
  constructor(message = 'No tienes permiso para realizar esta acción.') {
    super(message, 403);
  }
}

/** 404 - Recurso inexistente. */
export class NotFoundError extends AppError {
  constructor(message = 'El recurso solicitado no existe.') {
    super(message, 404);
  }
}

/** 409 - Conflicto con el estado actual (duplicados, horario ocupado, cupos agotados). */
export class ConflictError extends AppError {
  constructor(message) {
    super(message, 409);
  }
}

/** 423 - Cuenta bloqueada temporalmente (CA-02.5). */
export class LockedError extends AppError {
  constructor(message, lockedUntil) {
    super(message, 423);
    this.lockedUntil = lockedUntil;
  }

  toJSON() {
    return { message: this.message, lockedUntil: this.lockedUntil };
  }
}
