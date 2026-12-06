-- =====================================================================
-- CanchApp - Esquema de la base de datos PostgreSQL
-- Ejecutar sobre la base de datos "canchapp" (ver README / manual técnico).
-- El script es idempotente: puede ejecutarse varias veces sin error.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------
-- Usuarios (HU-01 a HU-05)
--   password_hash es NULL para cuentas creadas con Google (CA-03.2).
--   failed_login_attempts / locked_until: bloqueo tras 5 intentos (CA-02.5).
--   biometric_key_hash: llave del dispositivo con biometría activada (CA-04.2).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  full_name VARCHAR(60) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT,
  google_id VARCHAR(120) UNIQUE,
  role VARCHAR(20) NOT NULL DEFAULT 'deportista'
    CHECK (role IN ('deportista','admin_club')),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  biometric_key_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
);

-- Tokens de recuperación de contraseña (HU-05, CA-05.5: vencen a los 30 min)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Sedes (clubes) con ubicación para búsqueda y GPS (HU-08, HU-09)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clubs (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  address VARCHAR(220) NOT NULL,
  neighborhood VARCHAR(100),
  city VARCHAR(100) NOT NULL DEFAULT 'Bogotá',
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Canchas con horario de atención y tarifa (HU-15)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courts (
  id BIGSERIAL PRIMARY KEY,
  club_id BIGINT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sport VARCHAR(60) NOT NULL,
  price_per_hour NUMERIC(12,2) NOT NULL CHECK (price_per_hour > 0),
  open_time TIME NOT NULL DEFAULT '06:00',
  close_time TIME NOT NULL DEFAULT '22:00',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (club_id, name),
  CHECK (close_time > open_time)
);

-- ---------------------------------------------------------------------
-- Reservas (HU-10, HU-11)
--   'pendiente'  = Pendiente de pago (pago en efectivo en la sede)
--   'confirmada' = pago registrado por el administrador del club
--   'cancelada'  = cancelada por el deportista
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  court_id BIGINT NOT NULL REFERENCES courts(id),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pendiente'
    CHECK (status IN ('pendiente','confirmada','cancelada')),
  total_price NUMERIC(12,2) NOT NULL CHECK (total_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  CHECK (end_at > start_at)
);

-- CA-10.3: una cancha no puede tener dos reservas activas en la misma franja.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reservations_no_overlap') THEN
    ALTER TABLE reservations
      ADD CONSTRAINT reservations_no_overlap
      EXCLUDE USING gist (
        court_id WITH =,
        tstzrange(start_at, end_at, '[)') WITH &&
      ) WHERE (status IN ('pendiente','confirmada'));
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- Notificaciones (HU-12, RF2)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL
    CHECK (type IN ('reserva_confirmada','reserva_cancelada','pago_pendiente','promocion','recordatorio_torneo')),
  title VARCHAR(120) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Partidos abiertos / bolsa de jugadores (HU-13, RF5)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS open_matches (
  id BIGSERIAL PRIMARY KEY,
  created_by BIGINT NOT NULL REFERENCES users(id),
  club_id BIGINT NOT NULL REFERENCES clubs(id),
  sport VARCHAR(60) NOT NULL,
  skill_level VARCHAR(20) NOT NULL CHECK (skill_level IN ('Recreativo','Intermedio','Avanzado')),
  starts_at TIMESTAMPTZ NOT NULL,
  required_players INTEGER NOT NULL CHECK (required_players > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'abierto'
);

CREATE TABLE IF NOT EXISTS match_players (
  match_id BIGINT NOT NULL REFERENCES open_matches(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (match_id, user_id)
);

-- ---------------------------------------------------------------------
-- Torneos (HU-14, HU-16, RF6) - cupos entre 2 y 64 (CA-16.2)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tournaments (
  id BIGSERIAL PRIMARY KEY,
  club_id BIGINT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  created_by BIGINT NOT NULL REFERENCES users(id),
  name VARCHAR(120) NOT NULL,
  sport VARCHAR(60) NOT NULL,
  prize NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (prize >= 0),
  starts_at TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 2 AND 64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tournament_registrations (
  tournament_id BIGINT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tournament_id, user_id)
);

-- Índices de apoyo para las consultas más frecuentes
CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_courts_club ON courts(club_id);
