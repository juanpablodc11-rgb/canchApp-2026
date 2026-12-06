import { BaseModel } from './BaseModel.js';

/**
 * Sede o club deportivo. Conoce su ubicación y sabe calcular la distancia
 * a un punto (HU-09) con la fórmula de Haversine.
 */
export class Club extends BaseModel {
  static EARTH_RADIUS_KM = 6371;

  constructor({ id, name, address, neighborhood = null, city = 'Bogotá', latitude = null, longitude = null, createdBy = null }) {
    super(id);
    this.name = name;
    this.address = address;
    this.neighborhood = neighborhood;
    this.city = city;
    this.latitude = latitude == null ? null : Number(latitude);
    this.longitude = longitude == null ? null : Number(longitude);
    this.createdBy = createdBy == null ? null : Number(createdBy);
    this.courts = [];
    this.distanceKm = null;
  }

  hasLocation() {
    return Number.isFinite(this.latitude) && Number.isFinite(this.longitude);
  }

  /** Distancia en kilómetros (1 decimal) hasta las coordenadas recibidas. */
  distanceTo(latitude, longitude) {
    if (!this.hasLocation()) return null;
    const toRad = degrees => (degrees * Math.PI) / 180;
    const dLat = toRad(latitude - this.latitude);
    const dLng = toRad(longitude - this.longitude);
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(this.latitude)) * Math.cos(toRad(latitude)) * Math.sin(dLng / 2) ** 2;
    const km = 2 * Club.EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
    return Math.round(km * 10) / 10;
  }

  addCourt(court) {
    this.courts.push(court);
  }

  get sports() {
    return [...new Set(this.courts.map(court => court.sport))];
  }

  toJSON() {
    return { ...this, sports: this.sports };
  }
}
