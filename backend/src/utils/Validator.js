import { ValidationError } from '../errors/AppError.js';

/**
 * Reglas comunes de validación de formularios (documento Actividad 4,
 * sección "Criterios de aceptación"): campos obligatorios, formato de correo,
 * contraseñas alfanuméricas de 8 a 16 caracteres, etc.
 *
 * Se usa acumulando errores por campo y lanzando un único ValidationError:
 *   new Validator(body).required('email').email('email').throwIfInvalid();
 */
export class Validator {
  static MESSAGES = Object.freeze({
    required: 'Este campo es obligatorio',
    email: 'Ingresa un correo electrónico válido',
    password: 'La contraseña debe tener entre 8 y 16 caracteres, con letras y números',
    passwordMatch: 'Las contraseñas no coinciden',
    fullName: 'El nombre debe tener entre 3 y 60 caracteres y solo letras y espacios'
  });

  static EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  static PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
  static NAME_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü ]{3,60}$/;

  #data;
  #errors = {};

  constructor(data = {}) {
    this.#data = data ?? {};
  }

  #value(field) {
    const value = this.#data[field];
    return typeof value === 'string' ? value.trim() : value;
  }

  #fail(field, message) {
    if (!this.#errors[field]) this.#errors[field] = message;
    return this;
  }

  static isEmpty(value) {
    return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  }

  required(...fields) {
    for (const field of fields) {
      if (Validator.isEmpty(this.#data[field])) this.#fail(field, Validator.MESSAGES.required);
    }
    return this;
  }

  email(field) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && !Validator.EMAIL_REGEX.test(value)) this.#fail(field, Validator.MESSAGES.email);
    return this;
  }

  password(field) {
    const value = this.#data[field];
    if (!Validator.isEmpty(value) && !Validator.PASSWORD_REGEX.test(value)) this.#fail(field, Validator.MESSAGES.password);
    return this;
  }

  matches(field, otherField) {
    if (!Validator.isEmpty(this.#data[field]) && this.#data[field] !== this.#data[otherField]) {
      this.#fail(field, Validator.MESSAGES.passwordMatch);
    }
    return this;
  }

  fullName(field) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && !Validator.NAME_REGEX.test(value)) this.#fail(field, Validator.MESSAGES.fullName);
    return this;
  }

  length(field, min, max, message) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && (value.length < min || value.length > max)) this.#fail(field, message);
    return this;
  }

  positiveNumber(field, message) {
    const value = this.#data[field];
    if (!Validator.isEmpty(value) && !(Number.isFinite(Number(value)) && Number(value) > 0)) this.#fail(field, message);
    return this;
  }

  integerBetween(field, min, max, message) {
    const value = Number(this.#data[field]);
    if (!Validator.isEmpty(this.#data[field]) && !(Number.isInteger(value) && value >= min && value <= max)) {
      this.#fail(field, message);
    }
    return this;
  }

  oneOf(field, options, message) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && !options.includes(value)) this.#fail(field, message);
    return this;
  }

  pattern(field, regex, message) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && !regex.test(value)) this.#fail(field, message);
    return this;
  }

  /** Regla personalizada: `check` recibe el valor y devuelve true si es válido. */
  custom(field, check, message) {
    const value = this.#value(field);
    if (!Validator.isEmpty(value) && !check(value)) this.#fail(field, message);
    return this;
  }

  get errors() {
    return { ...this.#errors };
  }

  get isValid() {
    return Object.keys(this.#errors).length === 0;
  }

  throwIfInvalid(message) {
    if (!this.isValid) throw new ValidationError(message, this.errors);
    return this;
  }
}
