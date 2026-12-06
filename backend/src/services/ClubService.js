import { BaseService } from './BaseService.js';
import { CourtService } from './CourtService.js';
import { Club } from '../models/Club.js';
import { Court } from '../models/Court.js';
import { ValidationError } from '../errors/AppError.js';

/**
 * Sedes para la pestaña Explorar: búsqueda por sede, barrio o ciudad (HU-08),
 * filtro por disciplina (CA-07.3) y orden por cercanía con GPS (HU-09).
 */
export class ClubService extends BaseService {
  static parseCoordinates(lat, lng) {
    if (lat === undefined && lng === undefined) return null;
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw new ValidationError('Las coordenadas no son válidas.');
    }
    return { latitude, longitude };
  }

  async explore({ search = '', sport = '', lat, lng } = {}) {
    const text = CourtService.validateSearch(search);
    const position = ClubService.parseCoordinates(lat, lng);

    const result = await this.query(
      `SELECT cl.id AS "clubId", cl.name AS "clubName", cl.address, cl.neighborhood, cl.city,
              cl.latitude, cl.longitude, cl.created_by AS "createdBy",
              c.id, c.name, c.sport, c.price_per_hour AS "pricePerHour",
              c.open_time AS "openTime", c.close_time AS "closeTime", c.is_active AS "isActive"
       FROM clubs cl JOIN courts c ON c.club_id = cl.id AND c.is_active = TRUE
       WHERE ($1 = '' OR cl.name ILIKE '%' || $1 || '%' OR cl.neighborhood ILIKE '%' || $1 || '%'
              OR cl.city ILIKE '%' || $1 || '%' OR cl.address ILIKE '%' || $1 || '%'
              OR c.name ILIKE '%' || $1 || '%')
         AND ($2 = '' OR c.sport = $2)
       ORDER BY cl.name, c.name`,
      [text, String(sport ?? '').trim()]
    );

    const clubs = new Map();
    for (const row of result.rows) {
      if (!clubs.has(row.clubId)) {
        clubs.set(row.clubId, new Club({
          id: row.clubId, name: row.clubName, address: row.address, neighborhood: row.neighborhood,
          city: row.city, latitude: row.latitude, longitude: row.longitude, createdBy: row.createdBy
        }));
      }
      clubs.get(row.clubId).addCourt(new Court(row));
    }

    const list = [...clubs.values()];
    if (position) {
      for (const club of list) club.distanceKm = club.distanceTo(position.latitude, position.longitude);
      list.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
    return list;
  }

  async listForAdmin(adminId) {
    const result = await this.query(
      `SELECT id, name, address, neighborhood, city, latitude, longitude, created_by AS "createdBy"
       FROM clubs WHERE created_by = $1 ORDER BY name`,
      [adminId]
    );
    return result.rows.map(row => new Club(row));
  }
}
