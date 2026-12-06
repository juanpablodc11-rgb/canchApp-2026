/**
 * Clase base (abstracta) de los modelos del dominio.
 *
 * Cada modelo hereda el identificador y el método toJSON(). Las subclases
 * sobrescriben toJSON() cuando necesitan ocultar datos (por ejemplo, el hash
 * de la contraseña en User) o agregar valores calculados (polimorfismo).
 */
export class BaseModel {
  constructor(id) {
    if (new.target === BaseModel) {
      throw new TypeError('BaseModel es abstracta: crea una subclase.');
    }
    this.id = id == null ? null : Number(id);
  }

  toJSON() {
    return { ...this };
  }
}
