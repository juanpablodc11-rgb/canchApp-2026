-- =====================================================================
-- CanchApp - Datos DEMOSTRATIVOS para pruebas del prototipo.
-- Ejecutar después de schema.sql. Es idempotente (no duplica registros).
--
-- Usuarios de prueba (contraseñas de PRUEBA, solo para desarrollo local):
--   admin@canchapp.test      / Admin2026    (rol admin_club)
--   deportista@canchapp.test / Jugador2026  (rol deportista)
--   capitan@canchapp.test    / Capitan2026  (rol deportista)
-- Los hashes fueron generados con bcryptjs (10 rondas).
-- Las sedes, coordenadas, precios, partidos y torneos son ficticios.
-- =====================================================================

-- Usuarios ------------------------------------------------------------
INSERT INTO users (full_name, email, password_hash, role)
SELECT v.full_name, v.email, v.password_hash, v.role
FROM (VALUES
  ('Administrador Club Central', 'admin@canchapp.test',
   '$2a$10$0OcoSmZUBt73IdUFMb42ZeSIgrrtZoFY1FXaXSgfx8V9RTZBHY/W.', 'admin_club'),
  ('Laura Deportista', 'deportista@canchapp.test',
   '$2a$10$sFpdhvi8gB59L8Q3Qrnc/.r9UZK.ZZsO3OBkk5CbN4GCz5zWFgznW', 'deportista'),
  ('Carlos Capitan', 'capitan@canchapp.test',
   '$2a$10$hPXz0lUytX34GXUcWB7jmeEaHblVP8gNUx8H6Ofv3XcBazPLpmxSa', 'deportista')
) AS v(full_name, email, password_hash, role)
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.email = v.email);

-- Sedes (clubes) ------------------------------------------------------
INSERT INTO clubs (name, address, neighborhood, city, latitude, longitude, created_by)
SELECT v.name, v.address, v.neighborhood, 'Bogotá', v.lat, v.lng,
       (SELECT id FROM users WHERE email = 'admin@canchapp.test')
FROM (VALUES
  ('Club Deportivo Central', 'Carrera 15 # 90-20', 'Chicó', 4.6760000, -74.0510000),
  ('Sede Norte Usaquén', 'Calle 119 # 6-30', 'Usaquén', 4.6990000, -74.0310000),
  ('Arena Salitre', 'Avenida Calle 26 # 68-50', 'Salitre', 4.6530000, -74.1040000),
  ('Club Sur Kennedy', 'Avenida Primero de Mayo # 72-10', 'Kennedy', 4.6270000, -74.1520000)
) AS v(name, address, neighborhood, lat, lng)
WHERE NOT EXISTS (SELECT 1 FROM clubs c WHERE c.name = v.name);

-- Si el club ya existía (seed anterior) se completan sus datos de ubicación y dueño.
UPDATE clubs SET latitude = 4.6760000, longitude = -74.0510000,
       created_by = (SELECT id FROM users WHERE email = 'admin@canchapp.test')
WHERE name = 'Club Deportivo Central' AND (latitude IS NULL OR created_by IS NULL);

-- Canchas: cubren las 10 disciplinas de RF3 ---------------------------
INSERT INTO courts (club_id, name, sport, price_per_hour, open_time, close_time)
SELECT c.id, v.name, v.sport, v.price, v.open_t::time, v.close_t::time
FROM (VALUES
  ('Club Deportivo Central', 'Cancha 1 - Pádel',        'Pádel',             80000, '06:00', '22:00'),
  ('Club Deportivo Central', 'Cancha 2 - Fútbol 5',     'Fútbol',           120000, '06:00', '23:00'),
  ('Club Deportivo Central', 'Cancha 3 - Tenis',        'Tenis',             65000, '06:00', '21:00'),
  ('Sede Norte Usaquén',     'Cancha de Squash 1',      'Squash',            50000, '07:00', '21:00'),
  ('Sede Norte Usaquén',     'Mesa de Ping pong 1',     'Ping pong',         25000, '08:00', '20:00'),
  ('Sede Norte Usaquén',     'Salón de Yoga',           'Yoga',              40000, '06:00', '20:00'),
  ('Sede Norte Usaquén',     'Cancha 2 - Pádel',        'Pádel',             85000, '06:00', '22:00'),
  ('Arena Salitre',          'Cancha de Voleibol',      'Voleibol',          60000, '07:00', '22:00'),
  ('Arena Salitre',          'Arena de Vóley playa',    'Vóley playa',       70000, '08:00', '20:00'),
  ('Arena Salitre',          'Simulador de golf 1',     'Simulador de golf', 90000, '09:00', '22:00'),
  ('Arena Salitre',          'Cancha Fútbol 7',         'Fútbol',           150000, '06:00', '23:00'),
  ('Club Sur Kennedy',       'Bolirana 1',              'Bolirana',          30000, '10:00', '23:00'),
  ('Club Sur Kennedy',       'Cancha Fútbol 5 Kennedy', 'Fútbol',           100000, '06:00', '23:00'),
  ('Club Sur Kennedy',       'Cancha de Tenis Kennedy', 'Tenis',             55000, '06:00', '20:00')
) AS v(club, name, sport, price, open_t, close_t)
JOIN clubs c ON c.name = v.club
WHERE NOT EXISTS (SELECT 1 FROM courts x WHERE x.club_id = c.id AND x.name = v.name);

-- Partidos abiertos (fechas relativas a la ejecución del seed) --------
INSERT INTO open_matches (created_by, club_id, sport, skill_level, starts_at, required_players)
SELECT (SELECT id FROM users WHERE email = 'capitan@canchapp.test'), c.id, v.sport, v.level,
       date_trunc('hour', NOW()) + v.offset_time::interval, v.players
FROM (VALUES
  ('Club Deportivo Central', 'Fútbol',   'Recreativo', '1 day 3 hours',  3),
  ('Arena Salitre',          'Fútbol',   'Intermedio', '2 days 5 hours', 2),
  ('Sede Norte Usaquén',     'Pádel',    'Avanzado',   '3 days 2 hours', 1),
  ('Arena Salitre',          'Voleibol', 'Recreativo', '4 days 4 hours', 4)
) AS v(club, sport, level, offset_time, players)
JOIN clubs c ON c.name = v.club
WHERE NOT EXISTS (SELECT 1 FROM open_matches m WHERE m.club_id = c.id AND m.sport = v.sport AND m.skill_level = v.level);

-- El partido de pádel avanzado queda COMPLETO para evidenciar CA-13.4
INSERT INTO match_players (match_id, user_id)
SELECT m.id, (SELECT id FROM users WHERE email = 'capitan@canchapp.test')
FROM open_matches m JOIN clubs c ON c.id = m.club_id
WHERE c.name = 'Sede Norte Usaquén' AND m.sport = 'Pádel' AND m.skill_level = 'Avanzado'
ON CONFLICT DO NOTHING;

-- Torneos -------------------------------------------------------------
INSERT INTO tournaments (club_id, created_by, name, sport, prize, starts_at, capacity)
SELECT c.id, (SELECT id FROM users WHERE email = 'admin@canchapp.test'),
       v.name, v.sport, v.prize, date_trunc('day', NOW()) + v.offset_time::interval, v.capacity
FROM (VALUES
  ('Club Deportivo Central', 'Copa Nocturna de Pádel',      'Pádel',   2000000, '10 days 19 hours', 16),
  ('Club Sur Kennedy',       'Torneo Relámpago Fútbol 5',   'Fútbol',  3000000, '15 days 8 hours',  12),
  ('Club Deportivo Central', 'Abierto de Tenis Individual', 'Tenis',   1500000, '20 days 9 hours',   2)
) AS v(club, name, sport, prize, offset_time, capacity)
JOIN clubs c ON c.name = v.club
WHERE NOT EXISTS (SELECT 1 FROM tournaments t WHERE t.name = v.name);

-- "Copa Nocturna de Pádel": la deportista demo ya está inscrita (CA-14.3)
INSERT INTO tournament_registrations (tournament_id, user_id)
SELECT t.id, u.id FROM tournaments t, users u
WHERE t.name = 'Copa Nocturna de Pádel' AND u.email = 'deportista@canchapp.test'
ON CONFLICT DO NOTHING;

-- "Abierto de Tenis Individual": cupos agotados (CA-14.4)
INSERT INTO tournament_registrations (tournament_id, user_id)
SELECT t.id, u.id FROM tournaments t, users u
WHERE t.name = 'Abierto de Tenis Individual'
  AND u.email IN ('capitan@canchapp.test', 'admin@canchapp.test')
ON CONFLICT DO NOTHING;

-- Notificaciones de ejemplo de los cuatro tipos (CA-12.3) -------------
INSERT INTO notifications (user_id, type, title, message, created_at)
SELECT u.id, v.type, v.title, v.message, NOW() - v.ago::interval
FROM users u
CROSS JOIN (VALUES
  ('promocion',           'Promoción de la semana',  '20 % de descuento en canchas de pádel de lunes a jueves antes de las 4:00 p. m.', '1 day 2 hours'),
  ('recordatorio_torneo', 'Copa Nocturna de Pádel',  'Recuerda que estás inscrita en la Copa Nocturna de Pádel.',                       '1 day')
) AS v(type, title, message, ago)
WHERE u.email = 'deportista@canchapp.test'
  AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = u.id AND n.title = v.title);
