/**
 * Orígenes del frontend que pueden llamar a la API.
 *
 * CLIENT_URL admite varias direcciones separadas por comas; la primera es la
 * dirección principal (se usa en el enlace de recuperación de contraseña).
 * Fuera de producción también se aceptan las direcciones de la red local
 * (por ejemplo http://192.168.1.20:5173) para probar desde un celular en el mismo Wi-Fi.
 */
const DEFAULT_CLIENT = 'http://localhost:5173';
const PRIVATE_NETWORK = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

export function clientUrls() {
  const urls = (process.env.CLIENT_URL || DEFAULT_CLIENT)
    .split(',')
    .map(url => url.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return urls.length ? urls : [DEFAULT_CLIENT];
}

export function primaryClientUrl() {
  return clientUrls()[0];
}

/** Función para la opción "origin" de cors. */
export function isAllowedOrigin(origin, callback) {
  const allowed = !origin // peticiones sin navegador (curl, pruebas)
    || clientUrls().includes(origin)
    || (process.env.NODE_ENV !== 'production' && PRIVATE_NETWORK.test(origin));
  callback(null, allowed);
}
