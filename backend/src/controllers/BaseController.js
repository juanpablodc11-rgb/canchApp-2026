/**
 * Clase base de los controladores.
 *
 * handle() envuelve cada método asíncrono para que cualquier error llegue al
 * middleware de errores (next) sin repetir try/catch en cada controlador.
 * Las subclases declaran sus acciones y las exponen con handle().
 */
export class BaseController {
  handle(methodName) {
    const method = this[methodName];
    if (typeof method !== 'function') throw new TypeError(`${this.constructor.name}.${methodName} no existe`);
    return async (req, res, next) => {
      try {
        await method.call(this, req, res);
      } catch (error) {
        next(error);
      }
    };
  }

  ok(res, data, status = 200) {
    return res.status(status).json({ data });
  }

  created(res, data, message) {
    return res.status(201).json({ data, message });
  }
}
