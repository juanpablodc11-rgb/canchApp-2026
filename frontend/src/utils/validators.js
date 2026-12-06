/**
 * Reglas de validación del lado del cliente (mismos mensajes que el backend),
 * para mostrar los errores mientras el usuario completa el formulario.
 * El backend vuelve a validar todo: estas reglas solo mejoran la experiencia.
 */
export const MESSAGES = {
  required: 'Este campo es obligatorio',
  email: 'Ingresa un correo electrónico válido',
  password: 'La contraseña debe tener entre 8 y 16 caracteres, con letras y números',
  passwordMatch: 'Las contraseñas no coinciden',
  fullName: 'El nombre debe tener entre 3 y 60 caracteres y solo letras y espacios'
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
const NAME = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü ]{3,60}$/;

const isEmpty = value => value === undefined || value === null || String(value).trim() === '';

export function validate(values, rules) {
  const errors = {};
  for (const [field, checks] of Object.entries(rules)) {
    const value = values[field];
    for (const check of checks) {
      const message = check(value, values);
      if (message) { errors[field] = message; break; }
    }
  }
  return errors;
}

export const rules = {
  required: value => (isEmpty(value) ? MESSAGES.required : null),
  email: value => (!isEmpty(value) && !EMAIL.test(String(value).trim()) ? MESSAGES.email : null),
  password: value => (!isEmpty(value) && !PASSWORD.test(value) ? MESSAGES.password : null),
  fullName: value => (!isEmpty(value) && !NAME.test(String(value).trim()) ? MESSAGES.fullName : null),
  matches: other => (value, values) => (!isEmpty(value) && value !== values[other] ? MESSAGES.passwordMatch : null)
};
