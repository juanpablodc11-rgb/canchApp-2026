<!--
  Fuente editable del documento final. Para regenerar el PDF:
    python docs/generar_pdf.py
  Sintaxis admitida: # títulos, párrafos, listas con "- ", tablas con "|",
  bloques de código con ```, imágenes ![Figura](ruta) y la marca [[SALTO]].
-->

# Introducción

CanchApp es una aplicación web móvil para reservar canchas deportivas en Bogotá, unirse a partidos abiertos e inscribirse en torneos. En la Actividad 2 el equipo formuló el problema: cerca del 70 % de las reservas de escenarios deportivos se siguen gestionando por llamadas o mensajería instantánea, lo que provoca cruces de horarios, canchas vacías y partidos cancelados por falta de jugadores. En la Actividad 4 se construyó y validó un prototipo funcional en Lovable, organizado en seis épicas y dieciséis historias de usuario con sus criterios de aceptación.

Este documento da continuidad a esas dos entregas y describe el proceso de implementación del prototipo mediante código en un lenguaje orientado a objetos. El propósito fue pasar de un prototipo navegable, cuyos datos eran simulados, a un software funcional con tres capas reales: una interfaz en React, una API REST en Node.js con Express y una base de datos PostgreSQL. Toda la lógica de negocio se escribió con clases de JavaScript, aplicando abstracción, encapsulamiento, herencia, polimorfismo y separación de responsabilidades.

La implementación se guió por las historias de usuario y por los 63 criterios de aceptación definidos en la Actividad 4. En esa actividad, 52 criterios habían quedado "por validar". En esta entrega cada criterio se relacionó con el código que lo cumple y con una prueba automatizada o una evidencia visual. Trabajar con buenas prácticas (validación de datos, consultas parametrizadas, transacciones, manejo centralizado de errores y pruebas) es lo que permite afirmar con evidencia que el software hace lo que las historias piden, y no solo que la pantalla existe.

[[SALTO]]

# Desarrollo

## 1. Descripción general del proyecto

CanchApp conecta a dos tipos de usuario. El deportista, que también puede actuar como capitán de equipo, busca canchas por disciplina, texto o cercanía, reserva franjas horarias, consulta y cancela sus reservas, recibe notificaciones, se une a partidos abiertos y se inscribe en torneos. El administrador de club registra sus canchas con horarios y tarifas, crea torneos y gestiona las reservas de sus sedes. Un visitante puede explorar la aplicación sin cuenta, pero debe registrarse para reservar, unirse o inscribirse.

| Épica | Propósito | Historias |
|---|---|---|
| E1 Autenticación y cuenta | Crear la cuenta e ingresar de forma segura | HU-01 a HU-06 |
| E2 Exploración y búsqueda | Encontrar canchas por disciplina, texto o cercanía | HU-07 a HU-09 |
| E3 Gestión de reservas | Reservar horarios y administrar las reservas propias | HU-10 y HU-11 |
| E4 Notificaciones | Informar el estado de reservas, pagos y torneos | HU-12 |
| E5 Comunidad deportiva | Completar equipos y participar en torneos | HU-13 y HU-14 |
| E6 Administración del club | Publicar canchas y torneos | HU-15 y HU-16 |

## 2. Continuidad de las actividades anteriores

La Actividad 2 definió el alcance: registro de jugadores y administradores, reservas en tiempo real, bolsa de jugadores y módulo administrativo. También fijó las restricciones de la primera fase, entre ellas que no habría pasarelas de pago internacionales, sino solo pagos locales o en efectivo. La Actividad 4 dividió ese alcance en historias más pequeñas, escribió criterios verificables y señaló los ajustes pendientes del prototipo: faltaba el enlace "¿Olvidaste tu contraseña?" (CA-05.1), la alerta de pago pendiente debía ser amarilla (CA-12.1) y quedaban por construir las pantallas de registro con validaciones, selección de horario, mis reservas y panel del administrador (figuras 7 a 11).

Esta entrega resolvió esos pendientes sobre el repositorio existente del equipo, sin crear estructuras paralelas. Antes de modificar el código se hizo un diagnóstico de lo que ya existía. Estos fueron los hallazgos principales:

- El frontend solo tenía la pestaña Explorar; las demás mostraban "se implementará en las siguientes iteraciones".
- El backend solo exponía dos rutas (canchas y reservas) y no tenía autenticación. El identificador del usuario llegaba en la URL, por lo que cualquiera podía reservar a nombre de otra persona.
- El servicio de canchas consultaba una columna `address` que no existe en la tabla `courts`, lo que habría producido un error 500 al buscar.
- El script de la base de datos existía, pero la base `canchapp` no se había creado en el servidor PostgreSQL local.
- Faltaban columnas que pedían los criterios de aceptación: horario de atención de la cancha (CA-15.1), bloqueo tras intentos fallidos (CA-02.5), tokens de recuperación (CA-05.5) y biometría por dispositivo (CA-04.2).

Con la aprobación del equipo se tomaron cuatro decisiones: completar el esquema existente y crear la base a partir de él, simular el ingreso con Google y la biometría igual que en el prototipo, mostrar el enlace de recuperación en modo desarrollo porque no hay servidor de correo, y adaptar la interfaz al diseño móvil del prototipo, con una barra inferior de cuatro pestañas.

## 3. Tecnologías utilizadas

| Capa | Tecnología | Uso en el proyecto |
|---|---|---|
| Frontend | React 18 y Vite 6 | Interfaz de una sola página, componentes funcionales y contexto de sesión |
| Backend | Node.js (ES Modules) y Express 4 | API REST organizada en rutas, controladores, servicios y modelos |
| Base de datos | PostgreSQL (probado en la versión 18.7) | Tablas relacionales, restricciones CHECK, UNIQUE y EXCLUDE |
| Seguridad | bcryptjs, jsonwebtoken y helmet | Hash de contraseñas, sesiones con JWT y cabeceras HTTP seguras |
| Conexión | pg (node-postgres) | Pool de conexiones y consultas parametrizadas |
| Pruebas | node:test (incluido en Node.js) | 39 pruebas unitarias y de integración |
| Herramientas | Git, GitHub y Visual Studio Code | Control de versiones y edición |

## 4. Arquitectura del sistema

El sistema sigue una arquitectura cliente-servidor en tres capas. El navegador ejecuta la aplicación React, que se comunica con la API mediante peticiones HTTP con cuerpo JSON. La API aplica las reglas de negocio y es la única que accede a PostgreSQL.

Dentro del backend, cada petición recorre las mismas capas, y cada una tiene una sola responsabilidad:

- **Rutas** (`routes/`): asocian una URL y un método HTTP con una acción y aplican los middlewares de autenticación y de rol.
- **Controladores** (`controllers/`): leen la petición, llaman al servicio y construyen la respuesta. Heredan de `BaseController`.
- **Servicios** (`services/`): contienen las reglas de negocio y las consultas SQL. Heredan de `BaseService`.
- **Modelos** (`models/`): representan las entidades del dominio con sus atributos y comportamiento. Heredan de `BaseModel`.
- **Errores** (`errors/`): jerarquía de clases que traduce cada fallo de negocio a un código HTTP.

```text
Navegador (React)
   |  fetch JSON + token JWT (ApiClient)
   v
Express: helmet -> cors -> json -> rutas -> middleware auth -> Controlador
   |                                                       |
   |                                                    Servicio  --->  Modelo (clases del dominio)
   |                                                       |
   |                                               pg Pool (consultas parametrizadas)
   v                                                       v
Manejador de errores (AppError -> código HTTP)        PostgreSQL "canchapp"
```

## 5. Estructura del frontend

Se conservó la carpeta `frontend/` con React y Vite. El antiguo `App.jsx`, que contenía toda la interfaz en un solo archivo, se dividió en pantallas y componentes reutilizables. Se mantuvieron la paleta oscura con acento verde y las tipografías DM Sans y Space Grotesk de la versión anterior.

| Carpeta o archivo | Contenido |
|---|---|
| `src/App.jsx` | Componente raíz: decide entre la pantalla de ingreso y la aplicación, y maneja la navegación |
| `src/main.jsx` | Punto de entrada; envuelve la app con los proveedores de sesión y mensajes |
| `src/context/AuthContext.jsx` | Estado global de sesión, modo visitante y llave biométrica del dispositivo |
| `src/services/api.js` | Clases `ApiClient` y `ApiError` para comunicarse con la API |
| `src/components/` | Barra inferior, modal de "necesitas una cuenta" y componentes de interfaz |
| `src/pages/` | Pantallas: ingreso, recuperación, inicio, explorar, reserva, mis reservas, perfil, notificaciones, partidos, torneos y panel del club |
| `src/utils/` | Validaciones del cliente y formatos de moneda, fecha y tiempo relativo |
| `src/data/disciplines.js` | Las 10 disciplinas de RF3 con icono y color |
| `src/styles.css` | Estilos móviles en modo oscuro |

## 6. Estructura del backend

Se conservó la carpeta `backend/` y su organización por capas. Los archivos existentes (`Court`, `Reservation`, `User`, `CourtService`, `ReservationService` y sus controladores y rutas) se corrigieron y ampliaron. Los archivos nuevos se ubicaron en las mismas carpetas.

| Carpeta | Archivos |
|---|---|
| `src/config/` | `database.js`: pool de conexiones a PostgreSQL |
| `src/errors/` | `AppError.js`: jerarquía de errores |
| `src/middlewares/` | `auth.js`: `requireAuth`, `optionalAuth` y `requireRole` |
| `src/models/` | `BaseModel`, `User`, `Club`, `Court`, `Reservation`, `OpenMatch`, `Tournament` y `Notification` |
| `src/services/` | `BaseService`, `AuthService`, `TokenService`, `ClubService`, `CourtService`, `ReservationService`, `NotificationService`, `MatchService` y `TournamentService` |
| `src/controllers/` | `BaseController` y un controlador por módulo, incluido `AdminController` |
| `src/routes/` | Rutas de autenticación, sedes, canchas, reservas, notificaciones, partidos, torneos y administración |
| `src/utils/` | `Validator.js` (reglas de formularios) y `dateTime.js` (hora de Bogotá) |
| `scripts/` | `setupDatabase.js`: crea la base de datos y ejecuta los scripts SQL |
| `tests/` | `unit.test.js` y `api.test.js` |

La API expone los siguientes recursos:

| Método y ruta | Acceso | Historia |
|---|---|---|
| POST /api/auth/register, /login, /google, /biometric | Público | HU-01 a HU-04 |
| POST /api/auth/forgot-password, /reset-password | Público | HU-05 |
| GET /api/auth/me · POST /api/auth/biometric/enable | Sesión | HU-02, HU-04 |
| GET /api/clubs?search=&sport=&lat=&lng= | Público | HU-07 a HU-09 |
| GET /api/courts/:id/availability?date= | Público | HU-10 |
| GET, POST /api/reservations · PATCH /api/reservations/:id/cancel | Sesión | HU-10, HU-11 |
| GET /api/notifications · PATCH /api/notifications/read-all | Sesión | HU-12 |
| GET /api/matches · POST /api/matches/:id/join | Público / Sesión | HU-13 |
| GET /api/tournaments · POST /api/tournaments/:id/register | Público / Sesión | HU-14 |
| /api/admin/clubs, /courts, /tournaments, /reservations | Solo admin_club | HU-15, HU-16 |

## 7. Descripción de la base de datos

La base `canchapp` se creó ejecutando el script `database/schema.sql`, que es idempotente: puede ejecutarse varias veces sin error. Se conservaron las nueve tablas del diseño original y se agregó una tabla para los tokens de recuperación.

| Tabla | Descripción | Relaciones |
|---|---|---|
| users | Deportistas y administradores (rol, hash de contraseña, intentos fallidos, bloqueo, Google, llave biométrica) | — |
| password_reset_tokens | Hash del token de recuperación y fecha de vencimiento (30 min) | users |
| clubs | Sedes con dirección, barrio, ciudad y coordenadas | users (dueño) |
| courts | Canchas con disciplina, tarifa por hora y horario de atención | clubs |
| reservations | Reservas con estado pendiente, confirmada o cancelada | users, courts |
| notifications | Alertas por tipo, título, mensaje y lectura | users |
| open_matches y match_players | Partidos abiertos y jugadores unidos | clubs, users |
| tournaments y tournament_registrations | Torneos con premio y cupos, e inscripciones | clubs, users |

Las reglas de negocio más importantes también se protegen en la base de datos, para que se cumplan aunque se omita una validación en el código:

- `UNIQUE (club_id, name)` en `courts`: no puede haber dos canchas con el mismo nombre en una sede (CA-15.3).
- `CHECK (price_per_hour > 0)` y `CHECK (close_time > open_time)` (CA-15.2).
- `CHECK (capacity BETWEEN 2 AND 64)` en `tournaments` (CA-16.2).
- Claves primarias compuestas en `match_players` y `tournament_registrations`: nadie se une ni se inscribe dos veces (CA-13.3, CA-14.3).
- Una restricción `EXCLUDE` con índice GiST impide que dos reservas activas de la misma cancha se crucen en el tiempo (CA-10.3):

```sql
ALTER TABLE reservations
  ADD CONSTRAINT reservations_no_overlap
  EXCLUDE USING gist (
    court_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('pendiente','confirmada'));
```

El archivo `database/seed.sql` carga datos demostrativos ficticios: tres usuarios de prueba, cuatro sedes de Bogotá con coordenadas, catorce canchas que cubren las diez disciplinas, cuatro partidos abiertos (uno completo) y tres torneos (uno sin cupos).

## 8. Proceso de implementación de las funcionalidades

El desarrollo se hizo por etapas, en el orden del plan aprobado:

- **Etapa 0, preparación:** se completó el esquema, se ampliaron los datos de prueba, se creó la base con `npm run db:setup` y se instalaron las dependencias del frontend.
- **Etapa 1, base orientada a objetos:** jerarquía de errores, `Validator`, `BaseModel`, `BaseService`, `BaseController`, `TokenService` y middlewares de autenticación.
- **Etapa 2, autenticación (HU-01 a HU-06):** registro con validaciones, ingreso con bloqueo de 15 minutos tras 5 intentos, Google y biometría simulados, y recuperación de contraseña con un token de un solo uso que vence a los 30 minutos.
- **Etapa 3, exploración (HU-07 a HU-09):** se corrigió la consulta de canchas, se agregó la búsqueda por sede, barrio o ciudad (2 a 50 caracteres) y se ordenan las sedes por distancia con la fórmula de Haversine.
- **Etapa 4, reservas (HU-10 y HU-11):** franjas de una hora dentro del horario de atención, franjas ocupadas y pasadas deshabilitadas, resumen previo, confirmación y cancelación hasta 2 horas antes.
- **Etapa 5, notificaciones (HU-12):** se generan al reservar, cancelar, registrar un pago o inscribirse, cada una con un nivel semántico (verde, amarillo, rojo).
- **Etapa 6, comunidad (HU-13 y HU-14):** unirse a partidos y a torneos con control de cupos dentro de una transacción con bloqueo de fila.
- **Etapa 7, panel del club (HU-15 y HU-16):** registro y edición de canchas, creación de torneos y registro del pago en efectivo de las reservas.
- **Etapa 8, frontend:** pantallas conectadas a la API según el prototipo.
- **Etapa 9, pruebas:** pruebas automatizadas y recorrido completo en el navegador.

Como la Actividad 2 limita la primera fase a pagos locales o en efectivo, cada reserva se crea con el estado "Pendiente de pago". El deportista recibe "¡Reserva confirmada!", porque la franja queda asegurada, junto con una alerta amarilla de pago pendiente. Cuando el administrador registra el pago en la sede, la reserva pasa a "Confirmada". Así se cubren los tres estados del criterio CA-11.1 y la notificación de pago pendiente de CA-12.3.

## 9. Aplicación de la programación orientada a objetos

| Principio | Dónde se aplica |
|---|---|
| Clases y objetos | Cada entidad del dominio (`User`, `Court`, `Reservation`...) y cada servicio y controlador es una clase. Las rutas crean instancias de los controladores, y estos de los servicios. |
| Abstracción | `BaseModel`, `BaseService`, `BaseController` y `AppError` definen lo común sin detalles concretos. `BaseModel` no se puede instanciar directamente. |
| Encapsulamiento | `User` guarda el hash de la contraseña y la llave biométrica en campos privados (`#passwordHash`), que nunca se envían al cliente. `Validator` y `ApiClient` ocultan su estado interno. |
| Herencia | Ocho modelos heredan de `BaseModel`, nueve servicios de `BaseService`, nueve controladores de `BaseController` y seis errores de `AppError`. |
| Polimorfismo | Cada modelo sobrescribe `toJSON()` para agregar valores calculados u ocultar datos. Cada error responde con su propio código y formato, y el manejador central los trata a todos igual. |
| Modularidad y responsabilidad única | Un archivo por clase; rutas, controladores, servicios y modelos tienen una sola función. |
| Reutilización | `withTransaction()`, `handle()` y `Validator` se usan en todos los módulos. `NotificationService` lo usan las reservas y los torneos. |

## 10. Clases, atributos y métodos relevantes

| Clase | Atributos principales | Métodos relevantes |
|---|---|---|
| User | fullName, email, role, failedLoginAttempts, lockedUntil, #passwordHash, #biometricKeyHash | hasPassword(), isClubAdmin(), isLocked(), reachesLockWith(), toJSON() |
| Club | name, address, neighborhood, city, latitude, longitude, courts | distanceTo(lat, lng), addCourt(), sports |
| Court | clubId, name, sport, pricePerHour, openTime, closeTime | dailySlots(), priceFor(horas) |
| Reservation | userId, courtId, startAt, endAt, status, totalPrice | statusLabel, isActive(), canBeCancelled(ahora) |
| OpenMatch | sport, skillLevel, startsAt, requiredPlayers, joinedPlayers | missingPlayers, isFull() |
| Tournament | name, sport, prize, startsAt, capacity, registeredCount | remainingSlots, isFull() |
| Notification | type, title, message, isRead, createdAt | severity |
| Validator | #data, #errors | required(), email(), password(), matches(), fullName(), throwIfInvalid() |
| AuthService | BCRYPT_ROUNDS, RESET_TOKEN_MINUTES | register(), login(), loginWithGoogle(), loginWithBiometric(), requestPasswordReset(), resetPassword() |
| ReservationService | courts, notifications | create(), cancel(), listForUser(), registerPayment() |
| BaseService | db | query(), withTransaction(trabajo) |
| ApiClient (frontend) | #baseUrl, #token | request(), login(), createReservation(), joinMatch()... |

## 11. Integración entre frontend, backend y PostgreSQL

El frontend usa una única instancia de `ApiClient`, que agrega el token JWT en la cabecera `Authorization` y convierte las respuestas de error en objetos `ApiError` con el código HTTP y los mensajes por campo. Así, cada formulario muestra el error debajo del campo correspondiente con el mismo texto que exigen los criterios de aceptación.

En el backend, el middleware `requireAuth` verifica el token y deja en `req.user` el identificador y el rol del usuario. Por eso las reservas siempre se registran a nombre de quien inició sesión, y `requireRole('admin_club')` impide que un deportista use el panel del club, aunque conozca las URL (CA-15.4). El servicio correspondiente ejecuta consultas parametrizadas con `pg`. Las operaciones que modifican varias tablas (por ejemplo, crear una reserva y sus notificaciones) se agrupan en una transacción.

La reserva concurrente, que el objetivo específico de la Actividad 2 pedía analizar, se resuelve en la base de datos: si dos personas confirman la misma franja al mismo tiempo, la restricción `EXCLUDE` rechaza la segunda inserción con el código `23P01`. El servicio lo traduce a un `ConflictError` con el mensaje de CA-10.3, y el frontend vuelve a cargar las franjas.

## 12. Fragmentos de código explicados

**Jerarquía de errores (herencia y polimorfismo).** `AppError` es la clase base y cada subclase fija su código HTTP. `ValidationError` sobrescribe `toJSON()` para incluir los errores por campo.

```javascript
export class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
  toJSON() { return { message: this.message }; }
}

export class ValidationError extends AppError {
  constructor(message = 'Revisa los datos ingresados.', fields = {}) {
    super(message, 400);
    this.fields = fields;
  }
  toJSON() { return { message: this.message, fields: this.fields }; }
}

// app.js: un solo manejador sirve para todas las subclases
app.use((err, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json(err.toJSON());
  res.status(500).json({ message: 'Error interno del servidor.' });
});
```

**Encapsulamiento en el modelo User.** El hash de la contraseña es un campo privado: solo se lee mediante un *getter* y `toJSON()` lo excluye.

```javascript
export class User extends BaseModel {
  static MAX_FAILED_ATTEMPTS = 5;
  #passwordHash;

  constructor({ id, fullName, email, role, passwordHash = null, lockedUntil = null }) {
    super(id);
    this.fullName = fullName;
    this.email = email;
    this.role = role;
    this.lockedUntil = lockedUntil ? new Date(lockedUntil) : null;
    this.#passwordHash = passwordHash;
  }
  get passwordHash() { return this.#passwordHash; }
  isLocked(now = new Date()) { return Boolean(this.lockedUntil && this.lockedUntil > now); }
  toJSON() { return { id: this.id, fullName: this.fullName, email: this.email, role: this.role }; }
}
```

**Validación reutilizable (CA-01.1 a CA-01.5).** El registro encadena las reglas comunes y lanza un único `ValidationError` con todos los campos inválidos.

```javascript
new Validator(data)
  .required('fullName', 'email', 'password', 'confirmPassword')
  .fullName('fullName')
  .email('email')
  .password('password')                     // 8 a 16 caracteres, letras y números
  .matches('confirmPassword', 'password')   // "Las contraseñas no coinciden"
  .throwIfInvalid();
```

**Transacciones reutilizables.** `BaseService` garantiza BEGIN, COMMIT o ROLLBACK, y todos los servicios lo heredan.

```javascript
async withTransaction(work) {
  const client = await this.db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
```

**Creación de la reserva y conflicto de horario (CA-10.3).**

```javascript
try {
  inserted = await this.query(
    `INSERT INTO reservations (user_id, court_id, start_at, end_at, status, total_price)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [userId, court.id, startAt, endAt, Reservation.STATUS.PENDING, court.priceFor(1)],
    client
  );
} catch (error) {
  // 23P01 = violación de la restricción EXCLUDE (otra reserva tomó la franja)
  if (error.code === '23P01') throw new ConflictError('Este horario ya fue reservado. Elige otro');
  throw error;
}
```

**Regla de cancelación en el modelo (CA-11.3).**

```javascript
static CANCELLATION_LIMIT_HOURS = 2;
canBeCancelled(now = new Date()) {
  const limit = Reservation.CANCELLATION_LIMIT_HOURS * 60 * 60 * 1000;
  return this.isActive() && this.startAt.getTime() - now.getTime() >= limit;
}
```

**Cliente HTTP del frontend.** `ApiClient` encapsula la URL base y el token. Los componentes solo llaman métodos con nombres de negocio.

```javascript
export class ApiClient {
  #baseUrl;
  #token = null;
  constructor(baseUrl) { this.#baseUrl = baseUrl.replace(/\/$/, ''); }
  setToken(token) { this.#token = token; }
  async request(method, path, body) {
    const response = await fetch(`${this.#baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json',
                 ...(this.#token ? { Authorization: `Bearer ${this.#token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(json.message, response.status, json.fields);
    return json;
  }
  createReservation(data) { return this.request('POST', '/reservations', data); }
}
```

[[SALTO]]

## 13. Evidencias de funcionamiento

Las siguientes capturas se tomaron el 6 de diciembre de 2026, con la aplicación real en ejecución (frontend en el puerto 5173, API en el 3000 y PostgreSQL local) y en una vista móvil de 375 × 812 píxeles. En la prueba de GPS, el navegador de pruebas no tenía sensor de ubicación, por lo que se le indicó una posición fija cercana a Kennedy. La aplicación calculó las distancias con esa posición.

![Figura 1. Pantalla de ingreso (HU-02, HU-03, HU-05, HU-06)](evidencias/01-ingreso.jpg)
![Figura 2. Registro con mensajes de validación (HU-01)](evidencias/02-registro-validaciones.jpg)
![Figura 3. Credenciales incorrectas sin indicar el dato que falló (CA-02.4)](evidencias/03-ingreso-credenciales-incorrectas.jpg)
![Figura 4. Pestaña Inicio con accesos y notificaciones sin leer](evidencias/04-inicio.jpg)
![Figura 5. Catálogo de las 10 disciplinas (HU-07)](evidencias/05-explorar-disciplinas.jpg)
![Figura 6. Permiso de ubicación precisa o aproximada (CA-09.2)](evidencias/06-permiso-ubicacion.jpg)
![Figura 7. Sedes ordenadas por distancia en km (CA-09.1)](evidencias/07-sedes-por-distancia.jpg)
![Figura 8. Búsqueda por barrio (HU-08)](evidencias/08-busqueda-barrio.jpg)
![Figura 9. Búsqueda sin coincidencias (CA-08.3)](evidencias/09-busqueda-sin-resultados.jpg)
![Figura 10. Sedes que ofrecen Pádel (CA-07.3)](evidencias/10-filtro-disciplina.jpg)
![Figura 11. Franjas horarias; las pasadas están deshabilitadas (CA-10.1, CA-10.2)](evidencias/11-franjas-horarias.jpg)
![Figura 12. Resumen antes de confirmar (CA-10.4)](evidencias/12-resumen-reserva.jpg)
![Figura 13. ¡Reserva confirmada! (CA-10.5)](evidencias/13-reserva-confirmada.jpg)
![Figura 14. Mis reservas con estado (CA-11.1)](evidencias/14-mis-reservas.jpg)
![Figura 15. Confirmación de cancelación (CA-11.2)](evidencias/15-confirmar-cancelacion.jpg)
![Figura 16. Reserva cancelada (CA-11.4)](evidencias/16-reserva-cancelada.jpg)
![Figura 17. Centro de notificaciones con colores semánticos (HU-12)](evidencias/17-notificaciones.jpg)
![Figura 18. Partidos abiertos con nivel y cupos (CA-13.2, CA-13.4)](evidencias/18-partidos-abiertos.jpg)
![Figura 19. Botón "Unido" tras unirse (CA-13.1, CA-13.3)](evidencias/19-unido-partido.jpg)
![Figura 20. Torneos con premio y cupos (CA-14.2 a CA-14.4)](evidencias/20-torneos.jpg)
![Figura 21. Inicio del flujo de inscripción (CA-14.1)](evidencias/21-confirmar-inscripcion.jpg)
![Figura 22. Inscripción realizada (CA-14.3)](evidencias/22-inscrito-torneo.jpg)
![Figura 23. Activación de la biometría en Perfil (CA-04.2)](evidencias/23-perfil-biometria.jpg)
![Figura 24. Huella no reconocida 1 de 3 (CA-04.3)](evidencias/24-biometria-no-reconocida.jpg)
![Figura 25. Solicitud del enlace de recuperación (CA-05.3)](evidencias/25-recuperar-contrasena.jpg)
![Figura 26. Nueva contraseña con validación (CA-05.4)](evidencias/26-nueva-contrasena-validacion.jpg)
![Figura 27. Contraseña actualizada (CA-05.6)](evidencias/27-contrasena-actualizada.jpg)
![Figura 28. Ingreso con Google simulado (HU-03)](evidencias/28-google-simulado.jpg)
![Figura 29. Visitante intenta reservar (CA-06.2)](evidencias/29-visitante-requiere-cuenta.jpg)
![Figura 30. Panel del club: canchas (HU-15)](evidencias/30-panel-club-canchas.jpg)
![Figura 31. Campos obligatorios de la cancha (CA-15.1)](evidencias/31-cancha-campos-obligatorios.jpg)
![Figura 32. Cancha duplicada en la sede (CA-15.3)](evidencias/32-cancha-duplicada.jpg)
![Figura 33. Cupos fuera de rango (CA-16.2)](evidencias/33-torneo-cupos-invalidos.jpg)
![Figura 34. Torneo publicado (CA-16.3)](evidencias/34-torneo-publicado.jpg)

[[SALTO]]

## 14. Pruebas realizadas y resultados obtenidos

Se ejecutaron dos tipos de prueba:

- **Pruebas automatizadas** (`npm test` en la carpeta `backend`): 12 pruebas unitarias de las clases del dominio y del validador, que no requieren base de datos, y 27 pruebas de integración que levantan la API contra PostgreSQL. Cada ejecución crea usuarios y datos con un sufijo único y los elimina al terminar. **Resultado: 39 pruebas, 39 aprobadas, 0 fallidas.** El reporte completo está en `docs/evidencias/resultado-pruebas.txt`.
- **Recorrido manual en el navegador**: se siguieron los flujos de deportista, visitante y administrador. Las capturas están en la sección anterior.

Entre los casos verificados por las pruebas automatizadas están: el bloqueo exacto de 15 minutos al quinto intento fallido, la misma respuesta de recuperación exista o no el correo, el vencimiento del enlace a los 30 minutos y su uso único, el rechazo de búsquedas de 1 o de 51 caracteres, el orden por distancia, el rechazo de la segunda reserva de una franja, **dos reservas simultáneas de la misma franja de las que solo una se confirma**, la prohibición de cancelar con menos de 2 horas, el acceso denegado (403) de un deportista al panel del club y el agotamiento de cupos de un torneo.

Durante el recorrido manual se encontraron y corrigieron tres defectos de presentación: el texto "1 sedes" (ahora "1 sede"), un doble punto al final del mensaje de reserva confirmada y un campo de hora que se salía del formulario en pantallas pequeñas. Después de las correcciones se repitieron las pruebas, con el mismo resultado.

### Matriz de seguimiento

| Historia | Criterios | Archivos principales | Estado | Evidencia |
|---|---|---|---|---|
| HU-01 Registro | CA-01.1 a 01.7 | AuthService, Validator, AuthPage | Probado | Fig. 2; pruebas HU-01 |
| HU-02 Ingreso con correo | CA-02.1 a 02.5 | AuthService, User, PasswordInput | Probado | Fig. 1 y 3; pruebas HU-02 |
| HU-03 Google | CA-03.1 a 03.3 | AuthService.loginWithGoogle, GoogleDialog | Probado (simulado) | Fig. 28; prueba HU-03 |
| HU-04 Biometría | CA-04.1 a 04.3 | AuthService, ProfilePage, BiometricDialog | Probado (simulado) | Fig. 23 y 24; prueba HU-04 |
| HU-05 Recuperar contraseña | CA-05.1 a 05.6 | AuthService, PasswordRecovery | Probado | Fig. 25 a 27; pruebas HU-05 |
| HU-06 Explorar sin cuenta | CA-06.1, 06.2 | App, LoginRequired, optionalAuth | Probado | Fig. 29 |
| HU-07 Disciplinas | CA-07.1 a 07.3 | ExplorePage, disciplines.js, ClubService | Probado; CA-07.2 parcial (faltan las fotografías) | Fig. 5 y 10 |
| HU-08 Búsqueda | CA-08.1 a 08.3 | CourtService.validateSearch, ClubService | Probado | Fig. 8 y 9; prueba HU-08 |
| HU-09 GPS | CA-09.1 a 09.3 | Club.distanceTo, ExplorePage | Probado | Fig. 6 y 7; prueba HU-09 |
| HU-10 Reservar | CA-10.1 a 10.5 | CourtService.availability, ReservationService.create, BookingPage | Probado | Fig. 11 a 13; pruebas HU-10 |
| HU-11 Mis reservas | CA-11.1 a 11.4 | Reservation, ReservationService.cancel, ReservationsPage | Probado | Fig. 14 a 16; pruebas HU-11 |
| HU-12 Notificaciones | CA-12.1 a 12.3 | Notification, NotificationService, NotificationsPage | Probado | Fig. 17; prueba HU-12 |
| HU-13 Partidos abiertos | CA-13.1 a 13.4 | OpenMatch, MatchService, MatchesPage | Probado | Fig. 18 y 19; prueba HU-13 |
| HU-14 Torneos | CA-14.1 a 14.4 | Tournament, TournamentService, TournamentsPage | Probado | Fig. 20 a 22; prueba HU-14 |
| HU-15 Registrar canchas | CA-15.1 a 15.5 | CourtService.create, AdminController, AdminPage | Probado | Fig. 30 a 32; pruebas HU-15 |
| HU-16 Crear torneo | CA-16.1 a 16.3 | TournamentService.create, AdminPage | Probado | Fig. 33 y 34; pruebas HU-16 |

### Limitaciones conocidas

- **Google y biometría están simulados**, como en el prototipo de la Actividad 4. En producción deben reemplazarse por Google Identity Services (verificando el token de Google en el backend) y por WebAuthn. La variable `ENABLE_SIMULATED_AUTH=false` desactiva el ingreso simulado con Google.
- **El enlace de recuperación no se envía por correo**, porque no hay un servidor SMTP configurado. En desarrollo se muestra en la pantalla y en la consola del backend.
- **Fotografías de las disciplinas (CA-07.2):** cada tarjeta busca la imagen `frontend/public/disciplinas/<nombre>.jpg`. Mientras el equipo no agregue las fotografías del prototipo, se muestra un fondo de color con el icono y el nombre.
- Los partidos abiertos se crean desde los datos de prueba, porque ninguna historia de usuario incluye su creación desde la aplicación.

[[SALTO]]

# Manual técnico

## Requisitos para ejecutar el proyecto

- Windows 10/11, macOS o Linux.
- Node.js 20 o superior (probado con Node.js 24.16) y npm.
- PostgreSQL 15 o superior (probado con la versión 18.7), con un usuario que pueda crear bases de datos.
- Git y Visual Studio Code (recomendado).

## Herramientas utilizadas

Visual Studio Code como editor, PowerShell como terminal, Git y GitHub para el control de versiones (repositorio `juanpablodc11-rgb/canchApp-2026`, rama `main`), npm para las dependencias y el navegador para las pruebas de interfaz.

## Estructura de carpetas

```text
CanchApp/
├── backend/
│   ├── scripts/setupDatabase.js     crea la base y ejecuta los scripts SQL
│   ├── src/
│   │   ├── app.js / server.js       configuración de Express y arranque
│   │   ├── config/  errors/  middlewares/  utils/
│   │   ├── models/                  clases del dominio
│   │   ├── services/                reglas de negocio y SQL
│   │   ├── controllers/             manejo de peticiones
│   │   └── routes/                  definición de la API
│   ├── tests/                       pruebas unitarias y de integración
│   ├── .env.example                 plantilla de variables de entorno
│   └── package.json
├── database/
│   ├── schema.sql                   estructura de la base de datos
│   └── seed.sql                     datos demostrativos
├── frontend/
│   ├── public/disciplinas/          fotografías de las disciplinas (opcional)
│   ├── src/                         App, pages, components, context, services, utils
│   └── package.json
├── docs/                            documento final, evidencias y generador del PDF
└── README.md
```

## Instalación de dependencias

Abra una terminal de PowerShell en Visual Studio Code (menú Terminal > Nueva terminal) y ejecute, desde la carpeta raíz del proyecto:

```powershell
cd backend
npm install
cd ..\frontend
npm install
cd ..
```

## Configuración de variables de entorno

Copie la plantilla y edite el archivo `backend\.env` con los datos de su PostgreSQL local. Este archivo **no se sube** al repositorio (está en `.gitignore`).

```powershell
Copy-Item backend\.env.example backend\.env
```

| Variable | Ejemplo | Descripción |
|---|---|---|
| PORT | 3000 | Puerto de la API |
| DATABASE_URL | postgresql://postgres:CLAVE@localhost:5432/canchapp | Conexión a PostgreSQL |
| JWT_SECRET | (texto largo y aleatorio) | Clave con la que se firman las sesiones |
| CLIENT_URL | http://localhost:5173 | Origen permitido por CORS y base del enlace de recuperación |
| ENABLE_SIMULATED_AUTH | true | Habilita Google simulado (poner false en producción) |
| DB_SSL | false | true solo si PostgreSQL exige SSL |

El frontend usa por defecto `http://localhost:3000/api`. Para otra dirección, cree `frontend\.env` con `VITE_API_URL=https://servidor/api`.

## Configuración de la base de datos

Con PostgreSQL en ejecución y `DATABASE_URL` configurada, ejecute:

```powershell
cd backend
npm run db:setup
```

El script crea la base `canchapp` si no existe y ejecuta `schema.sql` y `seed.sql`. Puede repetirse sin duplicar datos. Para crear solo la estructura, sin datos de prueba, use `npm run db:setup -- --sin-datos`. Si prefiere pgAdmin o psql, cree la base `canchapp` y ejecute los dos archivos en ese orden.

Usuarios de prueba creados por `seed.sql` (contraseñas solo para desarrollo local):

| Correo | Contraseña | Rol |
|---|---|---|
| admin@canchapp.test | Admin2026 | Administrador de club |
| deportista@canchapp.test | Jugador2026 | Deportista |
| capitan@canchapp.test | Capitan2026 | Deportista |

## Comandos para ejecutar frontend y backend

Use dos terminales de PowerShell.

Terminal 1, API (desde la raíz del proyecto):

```powershell
cd backend
npm run dev
```

Debe mostrar `CanchApp API disponible en http://localhost:3000`. Si muestra "No fue posible conectar con PostgreSQL", revise que el servicio de PostgreSQL esté iniciado y que `DATABASE_URL` sea correcta.

Terminal 2, interfaz (desde la raíz del proyecto):

```powershell
cd frontend
npm run dev
```

Abra http://localhost:5173 en el navegador. Para verlo como en un celular, use las herramientas de desarrollador (F12) y el modo de dispositivo.

## Descripción de los archivos principales

| Archivo | Función |
|---|---|
| backend/src/server.js | Carga `.env`, prueba la conexión a PostgreSQL y arranca el servidor |
| backend/src/app.js | Registra middlewares, rutas y el manejador central de errores |
| backend/src/services/AuthService.js | Registro, ingreso, bloqueo, Google, biometría y recuperación |
| backend/src/services/ReservationService.js | Crear, listar y cancelar reservas, y registrar pagos |
| backend/src/services/CourtService.js | Catálogo, disponibilidad y administración de canchas |
| backend/src/utils/Validator.js | Reglas comunes de validación con sus mensajes |
| database/schema.sql | Tablas, restricciones e índices |
| frontend/src/App.jsx | Navegación entre la pantalla de ingreso, las pestañas y las pantallas secundarias |
| frontend/src/services/api.js | Cliente HTTP de la API |
| frontend/src/context/AuthContext.jsx | Sesión, modo visitante y biometría del dispositivo |

## Funcionalidades implementadas

Las funcionalidades corresponden a las dieciséis historias de usuario descritas en la sección 8 y en la matriz de seguimiento: registro e ingreso con correo, Google simulado, biometría simulada, recuperación de contraseña, exploración sin cuenta, catálogo de disciplinas, búsqueda, ordenamiento por GPS, reserva de franjas, consulta y cancelación de reservas, centro de notificaciones, partidos abiertos, torneos, registro de canchas y creación de torneos, además del registro del pago en efectivo por parte del administrador.

## Clases y métodos relevantes

Consulte la sección 10, que resume los atributos y métodos de cada clase. Todas las clases del backend están documentadas con comentarios en el código fuente, que indican la historia y el criterio de aceptación que atienden.

## Procedimiento de ejecución y verificación

1. Verificar la API: abrir http://localhost:3000/api/health, que debe responder `{"status":"ok","application":"CanchApp API"}`.
2. Ejecutar las pruebas automatizadas con la API detenida o en ejecución (usan un puerto propio):

```powershell
cd backend
npm test
```

El resultado esperado es `tests 39`, `pass 39`, `fail 0`. Las pruebas de integración requieren que `npm run db:setup` se haya ejecutado, porque usan el usuario administrador de prueba.

3. Recorrido manual sugerido: ingresar como `deportista@canchapp.test`, buscar "Usaquén", activar la ubicación, reservar una franja de mañana, revisar las notificaciones, cancelar la reserva, unirse a un partido e inscribirse en un torneo. Luego cerrar sesión, ingresar como `admin@canchapp.test` y abrir el Panel del club desde Inicio o Perfil.
4. Generar nuevamente este PDF después de editar `docs/Documento_Final_CanchApp.md` (requiere Python con la librería reportlab):

```powershell
python docs\generar_pdf.py
```

[[SALTO]]

# Conclusiones

La implementación transformó el prototipo de la Actividad 4 en un software funcional de tres capas. Las dieciséis historias de usuario quedaron implementadas sobre el repositorio existente del equipo: se corrigieron los archivos que ya existían, se completó el esquema de la base de datos sin eliminar tablas y se agregaron solo los archivos necesarios en las carpetas que el proyecto ya usaba. De los 63 criterios de aceptación, que en la actividad anterior tenían 52 pendientes por validar, todos cuentan ahora con una prueba automatizada, una evidencia visual o ambas. La única excepción parcial es CA-07.2, que depende de cargar las fotografías de las disciplinas.

La programación orientada a objetos aportó orden y reutilización. Las clases base (`BaseModel`, `BaseService`, `BaseController` y `AppError`) evitaron repetir el manejo de transacciones, de errores y de respuestas en cada módulo. El encapsulamiento del modelo `User` impide, por diseño, que el hash de una contraseña llegue al navegador. El polimorfismo de `toJSON()` y de la jerarquía de errores permitió que un solo manejador responda correctamente a situaciones muy distintas.

Las buenas prácticas tuvieron un efecto medible. Las consultas parametrizadas evitan la inyección SQL. El token de sesión corrigió una falla de seguridad del código inicial, en el que cualquier persona podía reservar a nombre de otra. Llevar las reglas críticas a la base de datos, en especial la restricción que impide reservas cruzadas, resolvió el problema de doble agendamiento planteado desde la Actividad 2 incluso con peticiones simultáneas, como lo demostró la prueba de concurrencia.

Finalmente, las 39 pruebas automatizadas y el recorrido en el navegador mostraron que verificar cada criterio es parte del desarrollo y no un paso posterior: gracias a ellos se detectaron y corrigieron defectos antes de la entrega. Como trabajo futuro quedan integrar el ingreso real con Google y WebAuthn, configurar el envío de correos, cargar las fotografías de las disciplinas y desplegar la aplicación en un servidor en la nube, como lo prevé la fase de cierre de la Actividad 2.

[[SALTO]]

# Referencias

Báez Pérez, C. I., y Suárez Zarabanda, M. I. (2013). *Proceso de desarrollo de software: Basado en la articulación de RUP y CMMI priorizando su calidad* (pp. 11-16). Universidad de Boyacá.

Cámara de Comercio de Bogotá e Instituto Distrital de Recreación y Deporte. (2024). *Iniciativa Clúster del Deporte y la Recreación de Bogotá y Cundinamarca: Caracterización del ecosistema deportivo y empresarial*. Alcaldía Mayor de Bogotá.

Express. (s. f.). *Express: Fast, unopinionated, minimalist web framework for Node.js*. https://expressjs.com/

Gual Ortí, J. (2016). *Fundamentos del modelado y prototipado virtual en el diseño de productos*. Universitat Jaume I, Servei de Comunicació i Publicacions.

Márquez Solís, Y. (2019). *Calidad del software* [Video]. YouTube. Universidad Continental.

Node.js. (s. f.). *Node.js documentation*. https://nodejs.org/docs/latest/api/

Omaña, M. (2012). *Manufactura esbelta: Una contribución para el desarrollo de software con calidad* (pp. 14-18).

PostgreSQL Global Development Group. (s. f.). *PostgreSQL documentation*. https://www.postgresql.org/docs/

React. (s. f.). *React reference overview*. https://react.dev/reference/react

Suárez, E. C. (2017). Prototipo, contexto e ingeniería del software. *Estudios de Postgrado en Sistemas de Información*, 2-20.

Recuerde que para consultar los recursos debe ingresar a la sección de recursos bibliográficos de la unidad.
