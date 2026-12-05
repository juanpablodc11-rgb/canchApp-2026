-- Datos demostrativos. Los usuarios se insertan desde el futuro módulo de registro
-- porque password_hash debe contener un hash real generado por bcrypt.
INSERT INTO clubs (name, address, neighborhood, city)
SELECT 'Club Deportivo Central', 'Carrera 15 # 90-20', 'Chicó', 'Bogotá'
WHERE NOT EXISTS (SELECT 1 FROM clubs WHERE name = 'Club Deportivo Central');

INSERT INTO courts (club_id, name, sport, price_per_hour)
SELECT c.id, v.name, v.sport, v.price
FROM clubs c
CROSS JOIN (VALUES
 ('Cancha 1 - Pádel','Pádel',80000),
 ('Cancha 2 - Fútbol 5','Fútbol',120000),
 ('Cancha 3 - Tenis','Tenis',65000)
) AS v(name,sport,price)
WHERE c.name = 'Club Deportivo Central'
AND NOT EXISTS (SELECT 1 FROM courts x WHERE x.club_id=c.id AND x.name=v.name);
