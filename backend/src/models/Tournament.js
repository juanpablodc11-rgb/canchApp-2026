import { BaseModel } from './BaseModel.js';

/**
 * Torneo o campeonato creado por un club (HU-14, HU-16).
 */
export class Tournament extends BaseModel {
  static MIN_CAPACITY = 2;
  static MAX_CAPACITY = 64;

  constructor({
    id, clubId, clubName = null, address = null, createdBy = null, name, sport, prize,
    startsAt, capacity, registeredCount = 0, registeredByMe = false
  }) {
    super(id);
    this.clubId = Number(clubId);
    this.clubName = clubName;
    this.address = address;
    this.createdBy = createdBy == null ? null : Number(createdBy);
    this.name = name;
    this.sport = sport;
    this.prize = Number(prize);
    this.startsAt = new Date(startsAt);
    this.capacity = Number(capacity);
    this.registeredCount = Number(registeredCount);
    this.registeredByMe = Boolean(registeredByMe);
  }

  get remainingSlots() {
    return Math.max(this.capacity - this.registeredCount, 0);
  }

  isFull() {
    return this.remainingSlots === 0;
  }

  toJSON() {
    return { ...this, remainingSlots: this.remainingSlots, isFull: this.isFull() };
  }
}
