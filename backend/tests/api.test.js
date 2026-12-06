/**
 * Pruebas de integración de la API contra la base de datos PostgreSQL local.
 * Requisitos: backend/.env configurado y `npm run db:setup` ejecutado.
 *
 * Cada ejecución crea usuarios, una cancha y un torneo con un sufijo único y
 * los elimina al terminar, para no alterar los datos demostrativos.
 */
import 'dotenv/config';
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { pool } from '../src/config/database.js';

const RUN = Date.now().toString(36);
const PASSWORD = 'Prueba2026';
let server;
let baseUrl;
let adminToken;
let clubId;
let testCourtId;

async function api(method, path, { body, token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, ...json };
}

async function registerUser(tag) {
  const email = `t-${tag}-${RUN}@canchapp.test`;
  const res = await api('POST', '/api/auth/register', {
    body: { fullName: 'Usuario Prueba', email, password: PASSWORD, confirmPassword: PASSWORD }
  });
  assert.equal(res.status, 201, JSON.stringify(res));
  return { email, token: res.data.token, user: res.data.user };
}

function futureDate(days) {
  const d = new Date(Date.now() - 5 * 3600_000 + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const login = await api('POST', '/api/auth/login', { body: { email: 'admin@canchapp.test', password: 'Admin2026' } });
  assert.equal(login.status, 200, 'El usuario admin del seed debe existir. Ejecuta npm run db:setup');
  adminToken = login.data.token;
  const clubs = await api('GET', '/api/admin/clubs', { token: adminToken });
  clubId = clubs.data[0].id;
});

after(async () => {
  const emails = `t-%-${RUN}@canchapp.test`;
  await pool.query(`DELETE FROM reservations WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1) OR court_id IN (SELECT id FROM courts WHERE name LIKE $2)`, [emails, `%${RUN}%`]);
  await pool.query('DELETE FROM courts WHERE name LIKE $1', [`%${RUN}%`]);
  await pool.query('DELETE FROM tournaments WHERE name LIKE $1', [`%${RUN}%`]);
  await pool.query('DELETE FROM users WHERE email LIKE $1', [emails]);
  // Notificaciones que las pruebas generaron al administrador del seed.
  await pool.query(`DELETE FROM notifications WHERE message LIKE $1`, [`%${RUN}%`]);
  await pool.query(`DELETE FROM notifications WHERE user_id = (SELECT id FROM users WHERE email = 'admin@canchapp.test') AND message LIKE 'Usuario Prueba %'`);
  server.close();
  await pool.end();
});

describe('HU-01 Registro', () => {
  test('CA-01.1 a CA-01.5 validaciones por campo', async () => {
    const res = await api('POST', '/api/auth/register', {
      body: { fullName: 'J1', email: 'malo', password: 'corta', confirmPassword: 'otra' }
    });
    assert.equal(res.status, 400);
    assert.equal(res.fields.fullName, 'El nombre debe tener entre 3 y 60 caracteres y solo letras y espacios');
    assert.equal(res.fields.email, 'Ingresa un correo electrónico válido');
    assert.equal(res.fields.password, 'La contraseña debe tener entre 8 y 16 caracteres, con letras y números');
    assert.equal(res.fields.confirmPassword, 'Las contraseñas no coinciden');
    const empty = await api('POST', '/api/auth/register', { body: {} });
    assert.equal(empty.fields.email, 'Este campo es obligatorio');
  });

  test('CA-01.6 y CA-01.7 registro exitoso y correo duplicado', async () => {
    const email = `t-reg-${RUN}@canchapp.test`;
    const body = { fullName: 'Ana María Pérez', email, password: PASSWORD, confirmPassword: PASSWORD };
    const ok = await api('POST', '/api/auth/register', { body });
    assert.equal(ok.status, 201);
    assert.equal(ok.message, '¡Cuenta creada con éxito!');
    assert.ok(ok.data.token);
    assert.equal(ok.data.user.passwordHash, undefined);
    const dup = await api('POST', '/api/auth/register', { body: { ...body, email: email.toUpperCase() } });
    assert.equal(dup.status, 409);
    assert.equal(dup.message, 'Este correo ya está registrado. Inicia sesión o recupera tu contraseña');
  });
});

describe('HU-02 Ingreso con correo', () => {
  test('CA-02.3 y CA-02.4 credenciales correctas e incorrectas', async () => {
    const { email } = await registerUser('login');
    const ok = await api('POST', '/api/auth/login', { body: { email, password: PASSWORD } });
    assert.equal(ok.status, 200);
    const me = await api('GET', '/api/auth/me', { token: ok.data.token });
    assert.equal(me.data.email, email);
    const bad = await api('POST', '/api/auth/login', { body: { email, password: 'Incorrecta1' } });
    const unknown = await api('POST', '/api/auth/login', { body: { email: `nadie-${RUN}@x.co`, password: 'Incorrecta1' } });
    assert.equal(bad.status, 401);
    assert.equal(bad.message, 'Correo o contraseña incorrectos');
    assert.equal(unknown.message, bad.message);
  });

  test('CA-02.5 bloqueo de 15 minutos tras 5 intentos fallidos', async () => {
    const { email } = await registerUser('lock');
    const statuses = [];
    for (let i = 0; i < 5; i += 1) {
      statuses.push((await api('POST', '/api/auth/login', { body: { email, password: 'Incorrecta1' } })).status);
    }
    assert.deepEqual(statuses, [401, 401, 401, 401, 423]);
    const blocked = await api('POST', '/api/auth/login', { body: { email, password: PASSWORD } });
    assert.equal(blocked.status, 423);
    assert.match(blocked.message, /bloqueado durante 15 minutos/);
    const minutes = (new Date(blocked.lockedUntil) - Date.now()) / 60000;
    assert.ok(minutes > 14 && minutes <= 15);
  });
});

describe('HU-03 Google (simulado) y HU-04 Biometría (simulada)', () => {
  test('CA-03.1 y CA-03.2 crea la cuenta una sola vez', async () => {
    const body = { email: `t-google-${RUN}@canchapp.test`, fullName: 'Pedro Google' };
    const first = await api('POST', '/api/auth/google', { body });
    const second = await api('POST', '/api/auth/google', { body });
    assert.equal(first.status, 200);
    assert.equal(first.data.user.id, second.data.user.id);
    const count = await pool.query('SELECT COUNT(*)::int n FROM users WHERE email = $1', [body.email]);
    assert.equal(count.rows[0].n, 1);
  });

  test('CA-04.1 y CA-04.2 ingreso con la llave del dispositivo', async () => {
    const { token, user } = await registerUser('bio');
    const denied = await api('POST', '/api/auth/biometric', { body: { userId: user.id, deviceKey: 'falsa' } });
    assert.equal(denied.status, 401);
    const enabled = await api('POST', '/api/auth/biometric/enable', { token });
    const ok = await api('POST', '/api/auth/biometric', { body: { userId: user.id, deviceKey: enabled.data.deviceKey } });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.biometricEnabled, true);
  });
});

describe('HU-05 Recuperación de contraseña', () => {
  test('CA-05.3 misma respuesta exista o no el correo', async () => {
    const { email } = await registerUser('reset1');
    const existing = await api('POST', '/api/auth/forgot-password', { body: { email } });
    const missing = await api('POST', '/api/auth/forgot-password', { body: { email: `nadie-${RUN}@x.co` } });
    assert.equal(existing.message, 'Te enviamos un enlace para restablecer tu contraseña');
    assert.equal(missing.message, existing.message);
  });

  test('CA-05.4 y CA-05.6 restablece la contraseña con el enlace', async () => {
    const { email } = await registerUser('reset2');
    const forgot = await api('POST', '/api/auth/forgot-password', { body: { email } });
    const token = new URL(forgot.data.devResetUrl).searchParams.get('resetToken');
    const weak = await api('POST', '/api/auth/reset-password', { body: { token, password: 'corta', confirmPassword: 'corta' } });
    assert.equal(weak.status, 400);
    const ok = await api('POST', '/api/auth/reset-password', { body: { token, password: 'NuevaClave9', confirmPassword: 'NuevaClave9' } });
    assert.equal(ok.message, 'Contraseña actualizada');
    const reused = await api('POST', '/api/auth/reset-password', { body: { token, password: 'OtraClave99', confirmPassword: 'OtraClave99' } });
    assert.equal(reused.status, 400);
    const login = await api('POST', '/api/auth/login', { body: { email, password: 'NuevaClave9' } });
    assert.equal(login.status, 200);
  });

  test('CA-05.5 el enlace vence a los 30 minutos', async () => {
    const { email } = await registerUser('reset3');
    const forgot = await api('POST', '/api/auth/forgot-password', { body: { email } });
    const token = new URL(forgot.data.devResetUrl).searchParams.get('resetToken');
    const row = await pool.query(
      `SELECT EXTRACT(EPOCH FROM (expires_at - created_at))/60 AS minutes FROM password_reset_tokens
       WHERE user_id = (SELECT id FROM users WHERE email = $1) ORDER BY id DESC LIMIT 1`, [email]);
    assert.equal(Math.round(Number(row.rows[0].minutes)), 30);
    await pool.query(`UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = (SELECT id FROM users WHERE email = $1)`, [email]);
    const expired = await api('POST', '/api/auth/reset-password', { body: { token, password: 'NuevaClave9', confirmPassword: 'NuevaClave9' } });
    assert.equal(expired.status, 400);
  });
});

describe('HU-07 a HU-09 Explorar', () => {
  test('CA-07.3 filtra sedes por disciplina', async () => {
    const res = await api('GET', `/api/clubs?sport=${encodeURIComponent('Pádel')}`);
    assert.equal(res.status, 200);
    assert.ok(res.data.length >= 1);
    assert.ok(res.data.every(club => club.courts.every(court => court.sport === 'Pádel')));
  });

  test('CA-08.1 a CA-08.3 búsqueda por barrio y límites', async () => {
    const byNeighborhood = await api('GET', '/api/clubs?search=Usaqu');
    assert.ok(byNeighborhood.data.some(club => club.neighborhood === 'Usaquén'));
    const byCity = await api('GET', '/api/clubs?search=Bogot');
    assert.ok(byCity.data.length >= 4);
    assert.equal((await api('GET', '/api/clubs?search=a')).status, 400);
    assert.equal((await api('GET', `/api/clubs?search=${'x'.repeat(51)}`)).status, 400);
    const none = await api('GET', '/api/clubs?search=zzzzzz');
    assert.deepEqual(none.data, []);
  });

  test('CA-09.1 ordena por distancia en km', async () => {
    // Coordenadas cercanas a Kennedy: esa sede debe aparecer primero.
    const res = await api('GET', '/api/clubs?lat=4.628&lng=-74.150');
    const distances = res.data.map(club => club.distanceKm);
    assert.equal(res.data[0].neighborhood, 'Kennedy');
    assert.deepEqual([...distances].sort((a, b) => a - b), distances);
    assert.ok(distances.every(km => typeof km === 'number'));
  });
});

describe('HU-15 Registrar canchas (administrador)', () => {
  test('CA-15.4 el deportista no accede', async () => {
    const { token } = await registerUser('noadmin');
    const res = await api('POST', '/api/admin/courts', { token, body: {} });
    assert.equal(res.status, 403);
  });

  test('CA-15.1 a CA-15.3 y CA-15.5', async () => {
    const invalid = await api('POST', '/api/admin/courts', { token: adminToken, body: { clubId, pricePerHour: 0 } });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.fields.name, 'Este campo es obligatorio');
    assert.equal(invalid.fields.pricePerHour, 'La tarifa debe ser un número mayor que cero');

    const body = { clubId, name: `Cancha Prueba ${RUN}`, sport: 'Tenis', openTime: '06:00', closeTime: '22:00', pricePerHour: 70000 };
    const created = await api('POST', '/api/admin/courts', { token: adminToken, body });
    assert.equal(created.status, 201);
    assert.equal(created.message, 'Cancha guardada');
    testCourtId = created.data.id;

    const dup = await api('POST', '/api/admin/courts', { token: adminToken, body });
    assert.equal(dup.status, 409);

    const catalog = await api('GET', `/api/courts?search=${encodeURIComponent(`Prueba ${RUN}`)}`);
    assert.equal(catalog.data[0].id, testCourtId);
  });
});

describe('HU-10 y HU-11 Reservas', () => {
  const date = futureDate(30);

  test('CA-10.1 y CA-10.2 disponibilidad y fechas pasadas', async () => {
    const past = await api('GET', `/api/courts/${testCourtId}/availability?date=2020-01-01`);
    assert.equal(past.status, 400);
    const res = await api('GET', `/api/courts/${testCourtId}/availability?date=${date}`);
    assert.equal(res.data.slots.length, 16);
    assert.ok(res.data.slots.every(slot => slot.available));
  });

  test('reservar exige sesión', async () => {
    const res = await api('POST', '/api/reservations', { body: { courtId: testCourtId, date, startTime: '08:00' } });
    assert.equal(res.status, 401);
  });

  test('CA-10.3, CA-10.5 y CA-11.4 reserva, conflicto, cancelación y liberación', async () => {
    const a = await registerUser('res-a');
    const b = await registerUser('res-b');
    const body = { courtId: testCourtId, date, startTime: '08:00' };
    const ok = await api('POST', '/api/reservations', { token: a.token, body });
    assert.equal(ok.status, 201);
    assert.equal(ok.message, '¡Reserva confirmada!');
    assert.equal(ok.data.totalPrice, 70000);
    assert.equal(ok.data.statusLabel, 'Pendiente de pago');

    const taken = await api('POST', '/api/reservations', { token: b.token, body });
    assert.equal(taken.status, 409);
    assert.equal(taken.message, 'Este horario ya fue reservado. Elige otro');

    const slots = await api('GET', `/api/courts/${testCourtId}/availability?date=${date}`);
    assert.equal(slots.data.slots.find(s => s.start === '08:00').available, false);

    const list = await api('GET', '/api/reservations', { token: a.token });
    assert.equal(list.data.length, 1);

    const forbidden = await api('PATCH', `/api/reservations/${ok.data.id}/cancel`, { token: b.token });
    assert.equal(forbidden.status, 403);

    const cancelled = await api('PATCH', `/api/reservations/${ok.data.id}/cancel`, { token: a.token });
    assert.equal(cancelled.data.status, 'cancelada');
    const again = await api('POST', '/api/reservations', { token: b.token, body });
    assert.equal(again.status, 201, 'la franja vuelve a quedar disponible');
  });

  test('CA-10.3 dos reservas simultáneas: solo una se confirma', async () => {
    const a = await registerUser('con-a');
    const b = await registerUser('con-b');
    const body = { courtId: testCourtId, date, startTime: '15:00' };
    const results = await Promise.all([
      api('POST', '/api/reservations', { token: a.token, body }),
      api('POST', '/api/reservations', { token: b.token, body })
    ]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  });

  test('CA-11.3 no se cancela con menos de 2 horas', async () => {
    const { token, user } = await registerUser('late');
    const inserted = await pool.query(
      `INSERT INTO reservations (user_id, court_id, start_at, end_at, status, total_price)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour', NOW() + INTERVAL '2 hours', 'pendiente', 70000) RETURNING id`,
      [user.id, testCourtId]);
    const list = await api('GET', '/api/reservations', { token });
    assert.equal(list.data[0].canCancel, false);
    const res = await api('PATCH', `/api/reservations/${inserted.rows[0].id}/cancel`, { token });
    assert.equal(res.status, 409);
  });

  test('el administrador registra el pago: Pendiente de pago -> Confirmada', async () => {
    const a = await registerUser('pay');
    const created = await api('POST', '/api/reservations', { token: a.token, body: { courtId: testCourtId, date, startTime: '10:00' } });
    const paid = await api('PATCH', `/api/admin/reservations/${created.data.id}/payment`, { token: adminToken });
    assert.equal(paid.data.statusLabel, 'Confirmada');
  });
});

describe('HU-12 Notificaciones', () => {
  test('CA-12.2 y CA-12.3 se generan al reservar y se ordenan por fecha', async () => {
    const a = await registerUser('notif');
    await api('POST', '/api/reservations', { token: a.token, body: { courtId: testCourtId, date: futureDate(31), startTime: '09:00' } });
    const res = await api('GET', '/api/notifications', { token: a.token });
    const types = res.data.map(n => n.type);
    assert.ok(types.includes('reserva_confirmada'));
    assert.ok(types.includes('pago_pendiente'));
    assert.equal(res.data.find(n => n.type === 'pago_pendiente').severity, 'warning');
    const dates = res.data.map(n => new Date(n.createdAt).getTime());
    assert.deepEqual([...dates].sort((x, y) => y - x), dates);
    assert.equal(res.unread, 2);
  });
});

describe('HU-13 Partidos abiertos', () => {
  test('CA-13.1, CA-13.3 y CA-13.4', async () => {
    const a = await registerUser('match');
    const list = await api('GET', '/api/matches', { token: a.token });
    const open = list.data.find(m => !m.isFull);
    const full = list.data.find(m => m.isFull);
    assert.ok(open && full, 'el seed debe tener un partido abierto y uno completo');
    for (const key of ['sport', 'clubName', 'startsAt', 'skillLevel', 'missingPlayers']) assert.ok(key in open, key);

    const joined = await api('POST', `/api/matches/${open.id}/join`, { token: a.token });
    assert.equal(joined.data.joinedByMe, true);
    assert.equal(joined.data.missingPlayers, open.missingPlayers - 1);
    assert.equal((await api('POST', `/api/matches/${open.id}/join`, { token: a.token })).status, 409);
    assert.equal((await api('POST', `/api/matches/${full.id}/join`, { token: a.token })).status, 409);
    await pool.query('DELETE FROM match_players WHERE match_id = $1 AND user_id = $2', [open.id, a.user.id]);
  });
});

describe('HU-14 y HU-16 Torneos', () => {
  test('CA-16.1 y CA-16.2 validaciones al crear', async () => {
    const res = await api('POST', '/api/admin/tournaments', {
      token: adminToken, body: { clubId, name: `Torneo ${RUN}`, sport: 'Pádel', prize: 100, startsAt: '2020-01-01T10:00', capacity: 65 }
    });
    assert.equal(res.status, 400);
    assert.equal(res.fields.capacity, 'Los cupos deben ser un número entero entre 2 y 64');
    const past = await api('POST', '/api/admin/tournaments', {
      token: adminToken, body: { clubId, name: `Torneo ${RUN}`, sport: 'Pádel', prize: 100, startsAt: '2020-01-01T10:00', capacity: 8 }
    });
    assert.equal(past.fields.startsAt, 'La fecha del torneo debe ser posterior a la actual');
  });

  test('CA-16.3, CA-14.2 a CA-14.4 publicar, inscribirse y agotar cupos', async () => {
    const created = await api('POST', '/api/admin/tournaments', {
      token: adminToken, body: { clubId, name: `Torneo Prueba ${RUN}`, sport: 'Pádel', prize: 500000, startsAt: `${futureDate(40)}T18:00`, capacity: 2 }
    });
    assert.equal(created.status, 201);
    const listed = (await api('GET', '/api/tournaments')).data.find(t => t.id === created.data.id);
    assert.equal(listed.remainingSlots, 2);

    const a = await registerUser('tour-a');
    const b = await registerUser('tour-b');
    const c = await registerUser('tour-c');
    const reg = await api('POST', `/api/tournaments/${created.data.id}/register`, { token: a.token });
    assert.equal(reg.data.registeredByMe, true);
    assert.equal((await api('POST', `/api/tournaments/${created.data.id}/register`, { token: a.token })).status, 409);
    await api('POST', `/api/tournaments/${created.data.id}/register`, { token: b.token });
    const full = await api('POST', `/api/tournaments/${created.data.id}/register`, { token: c.token });
    assert.equal(full.status, 409);
    assert.equal(full.message, 'No quedan cupos en este torneo');
  });
});
