import { BaseModel } from './BaseModel.js';

/**
 * Partido abierto de la bolsa de jugadores (HU-13).
 * Los cupos faltantes se calculan a partir de los jugadores unidos.
 */
export class OpenMatch extends BaseModel {
  static LEVELS = Object.freeze(['Recreativo', 'Intermedio', 'Avanzado']);

  constructor({
    id, clubId, clubName = null, address = null, sport, skillLevel, startsAt,
    requiredPlayers, joinedPlayers = 0, joinedByMe = false, createdBy = null
  }) {
    super(id);
    this.clubId = Number(clubId);
    this.clubName = clubName;
    this.address = address;
    this.sport = sport;
    this.skillLevel = skillLevel;
    this.startsAt = new Date(startsAt);
    this.requiredPlayers = Number(requiredPlayers);
    this.joinedPlayers = Number(joinedPlayers);
    this.joinedByMe = Boolean(joinedByMe);
    this.createdBy = createdBy == null ? null : Number(createdBy);
  }

  get missingPlayers() {
    return Math.max(this.requiredPlayers - this.joinedPlayers, 0);
  }

  isFull() {
    return this.missingPlayers === 0;
  }

  toJSON() {
    return { ...this, missingPlayers: this.missingPlayers, isFull: this.isFull() };
  }
}
