/**
 * Pruebas unitarias de las clases del dominio (no requieren base de datos).
 * Ejecutar desde backend:  npm test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Validator } from '../src/utils/Validator.js';
import { User } from '../src/models/User.js';
import { Club } from '../src/models/Club.js';
import { Court } from '../src/models/Court.js';
import { Reservation } from '../src/models/Reservation.js';
import { OpenMatch } from '../src/models/OpenMatch.js';
import { Tournament } from '../src/models/Tournament.js';
import { Notification } from '../src/models/Notification.js';
import { BaseModel } from '../src/models/BaseModel.js';
import { AppError, ConflictError, ValidationError, LockedError } from '../src/errors/AppError.js';

describe('Validator (reglas comunes de formularios)', () => {
  test('CA-01.1 campos obligatorios', () => {
    const v = new Validator({ fullName: '', email: '  ' }).required('fullName', 'email', 'password');
    assert.equal(v.isValid, false);
    assert.deepEqual(v.errors, {
      fullName: 'Este campo es obligatorio', email: 'Este campo es obligatorio', password: 'Este campo es obligatorio'
    });
  });

  test('CA-01.2 nombre solo letras y espacios entre 3 y 60', () => {
    assert.equal(new Validator({ n: 'José Pérez' }).fullName('n').isValid, true);
    assert.equal(new Validator({ n: 'Jo' }).fullName('n').isValid, false);
    assert.equal(new Validator({ n: 'Juan123' }).fullName('n').isValid, false);
    assert.equal(new Validator({ n: 'a'.repeat(61) }).fullName('n').isValid, false);
  });

  test('CA-01.3 formato de correo', () => {
    assert.equal(new Validator({ e: 'usuario@dominio.com' }).email('e').isValid, true);
    assert.equal(new Validator({ e: 'usuario@dominio' }).email('e').errors.e, 'Ingresa un correo electrónico válido');
  });

  test('CA-01.4 contraseña alfanumérica de 8 a 16 con letra y número', () => {
    for (const ok of ['Clave123', 'abc12345', 'A1b2C3d4E5f6G7h8']) assert.equal(new Validator({ p: ok }).password('p').isValid, true, ok);
    for (const bad of ['corta1', 'sololetras', '12345678', 'Clave_123', 'A1b2C3d4E5f6G7h8X']) {
      assert.equal(new Validator({ p: bad }).password('p').isValid, false, bad);
    }
  });

  test('CA-01.5 confirmación de contraseña', () => {
    const v = new Validator({ password: 'Clave123', confirmPassword: 'Clave124' }).matches('confirmPassword', 'password');
    assert.equal(v.errors.confirmPassword, 'Las contraseñas no coinciden');
  });

  test('throwIfInvalid lanza ValidationError con los campos', () => {
    assert.throws(() => new Validator({}).required('email').throwIfInvalid(), error =>
      error instanceof ValidationError && error.status === 400 && error.fields.email === 'Este campo es obligatorio');
  });
});

describe('Modelos (POO)', () => {
  test('BaseModel es abstracta', () => {
    assert.throws(() => new BaseModel(1), TypeError);
  });

  test('User encapsula el hash de la contraseña', () => {
    const user = new User({ id: 1, fullName: 'Ana', email: 'a@b.co', passwordHash: 'secreto' });
    assert.equal(user.hasPassword(), true);
    const json = JSON.parse(JSON.stringify(user));
    assert.equal(json.passwordHash, undefined);
    assert.equal(Object.keys(user).includes('passwordHash'), false);
    assert.equal(json.biometricEnabled, false);
  });

  test('User detecta bloqueo temporal (CA-02.5)', () => {
    const future = new Date(Date.now() + 60_000);
    assert.equal(new User({ id: 1, fullName: 'Ana', email: 'a@b.co', lockedUntil: future }).isLocked(), true);
    assert.equal(new User({ id: 1, fullName: 'Ana', email: 'a@b.co' }).reachesLockWith(5), true);
    assert.equal(new User({ id: 1, fullName: 'Ana', email: 'a@b.co' }).reachesLockWith(4), false);
  });

  test('Club calcula distancia en km (HU-09)', () => {
    const club = new Club({ id: 1, name: 'X', address: 'Y', latitude: 4.676, longitude: -74.051 });
    assert.equal(club.distanceTo(4.676, -74.051), 0);
    const km = club.distanceTo(4.699, -74.031);
    assert.ok(km > 3 && km < 4, `distancia ${km}`);
    assert.equal(new Club({ id: 2, name: 'Z', address: 'W' }).distanceTo(4, -74), null);
  });

  test('Court genera franjas de una hora dentro del horario', () => {
    const court = new Court({ id: 1, clubId: 1, name: 'C', sport: 'Tenis', pricePerHour: 50000, openTime: '06:00:00', closeTime: '09:00:00' });
    assert.deepEqual(court.dailySlots(), [
      { start: '06:00', end: '07:00' }, { start: '07:00', end: '08:00' }, { start: '08:00', end: '09:00' }
    ]);
    assert.equal(court.priceFor(1), 50000);
  });

  test('Reservation solo se cancela hasta 2 horas antes (CA-11.3)', () => {
    const now = new Date('2026-12-10T10:00:00-05:00');
    const make = (start, status = 'pendiente') => new Reservation({ id: 1, userId: 1, courtId: 1, startAt: start, endAt: start, status, totalPrice: 1 });
    assert.equal(make('2026-12-10T12:00:00-05:00').canBeCancelled(now), true);
    assert.equal(make('2026-12-10T11:59:00-05:00').canBeCancelled(now), false);
    assert.equal(make('2026-12-11T12:00:00-05:00', 'cancelada').canBeCancelled(now), false);
    assert.equal(make('2026-12-11T12:00:00-05:00').statusLabel, 'Pendiente de pago');
  });

  test('OpenMatch y Tournament calculan cupos (CA-13.4, CA-14.4)', () => {
    const match = new OpenMatch({ id: 1, clubId: 1, sport: 'Fútbol', skillLevel: 'Recreativo', startsAt: new Date(), requiredPlayers: 3, joinedPlayers: 3 });
    assert.equal(match.missingPlayers, 0);
    assert.equal(match.isFull(), true);
    const tournament = new Tournament({ id: 1, clubId: 1, name: 'T', sport: 'Pádel', prize: 1, startsAt: new Date(), capacity: 16, registeredCount: 5 });
    assert.equal(tournament.remainingSlots, 11);
    assert.equal(JSON.parse(JSON.stringify(tournament)).isFull, false);
  });

  test('Notification asigna nivel semántico por tipo (CA-12.1)', () => {
    const make = type => new Notification({ id: 1, userId: 1, type, title: 't', message: 'm', createdAt: new Date() });
    assert.equal(make('reserva_confirmada').severity, 'success');
    assert.equal(make('pago_pendiente').severity, 'warning');
  });
});

describe('Jerarquía de errores (herencia y polimorfismo)', () => {
  test('cada subclase define su código HTTP y su JSON', () => {
    const errors = [new ConflictError('x'), new ValidationError('y', { a: 'b' }), new LockedError('z', new Date(0))];
    assert.deepEqual(errors.map(e => e.status), [409, 400, 423]);
    assert.ok(errors.every(e => e instanceof AppError));
    assert.deepEqual(errors[1].toJSON(), { message: 'y', fields: { a: 'b' } });
  });
});
