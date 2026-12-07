/**
 * Cliente HTTP de la API de CanchApp.
 *
 * ApiClient encapsula la URL base, el token de sesión y el formato de las
 * respuestas; los componentes solo llaman métodos con nombres de negocio
 * (api.login, api.createReservation, ...). Los errores llegan como ApiError
 * con el código HTTP y los mensajes por campo que envía el backend.
 */
export class ApiError extends Error {
  constructor(message, status, fields = {}, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    Object.assign(this, extra);
  }
}

export class ApiClient {
  #baseUrl;
  #token = null;

  constructor(baseUrl) {
    this.#baseUrl = baseUrl.replace(/\/$/, '');
  }

  setToken(token) {
    this.#token = token;
  }

  async request(method, path, body) {
    let response;
    try {
      response = await fetch(`${this.#baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(this.#token ? { Authorization: `Bearer ${this.#token}` } : {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new ApiError('No hay conexión con el servidor. Verifica que el backend esté en ejecución.', 0);
    }
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      const { message, fields, ...extra } = json;
      throw new ApiError(message || 'Ocurrió un error inesperado.', response.status, fields, extra);
    }
    return json;
  }

  static query(params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') search.set(key, value);
    }
    const text = search.toString();
    return text ? `?${text}` : '';
  }

  // Autenticación (HU-01 a HU-05)
  register(data) { return this.request('POST', '/auth/register', data); }
  login(data) { return this.request('POST', '/auth/login', data); }
  loginWithGoogle(data) { return this.request('POST', '/auth/google', data); }
  loginWithBiometric(data) { return this.request('POST', '/auth/biometric', data); }
  enableBiometric() { return this.request('POST', '/auth/biometric/enable'); }
  disableBiometric() { return this.request('DELETE', '/auth/biometric'); }
  forgotPassword(email) { return this.request('POST', '/auth/forgot-password', { email }); }
  resetPassword(data) { return this.request('POST', '/auth/reset-password', data); }
  me() { return this.request('GET', '/auth/me'); }

  // Explorar y reservas (HU-07 a HU-11)
  exploreClubs(params) { return this.request('GET', `/clubs${ApiClient.query(params)}`); }
  getCourt(id) { return this.request('GET', `/courts/${id}`); }
  getAvailability(courtId, date) { return this.request('GET', `/courts/${courtId}/availability${ApiClient.query({ date })}`); }
  listReservations() { return this.request('GET', '/reservations'); }
  createReservation(data) { return this.request('POST', '/reservations', data); }
  cancelReservation(id) { return this.request('PATCH', `/reservations/${id}/cancel`); }

  // Notificaciones, partidos y torneos (HU-12 a HU-14)
  listNotifications() { return this.request('GET', '/notifications'); }
  markNotificationsRead() { return this.request('PATCH', '/notifications/read-all'); }
  listMatches() { return this.request('GET', '/matches'); }
  joinMatch(id) { return this.request('POST', `/matches/${id}/join`); }
  listTournaments() { return this.request('GET', '/tournaments'); }
  registerTournament(id) { return this.request('POST', `/tournaments/${id}/register`); }

  // Administración del club (HU-15, HU-16)
  adminClubs() { return this.request('GET', '/admin/clubs'); }
  adminCourts() { return this.request('GET', '/admin/courts'); }
  createCourt(data) { return this.request('POST', '/admin/courts', data); }
  updateCourt(id, data) { return this.request('PUT', `/admin/courts/${id}`, data); }
  adminTournaments() { return this.request('GET', '/admin/tournaments'); }
  createTournament(data) { return this.request('POST', '/admin/tournaments', data); }
  adminReservations() { return this.request('GET', '/admin/reservations'); }
  registerPayment(id) { return this.request('PATCH', `/admin/reservations/${id}/payment`); }
}

// Sin VITE_API_URL se usa la API del mismo equipo que sirve la página (localhost o la IP
// de la red local), en el puerto 3000. En la web, VITE_API_URL apunta a la API publicada.
const defaultApiUrl = `${window.location.protocol}//${window.location.hostname}:3000/api`;
export const api = new ApiClient(import.meta.env.VITE_API_URL || defaultApiUrl);
