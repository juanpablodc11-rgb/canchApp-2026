export class Court {
  constructor({ id, clubId, name, sport, address, pricePerHour, isActive = true }) {
    this.id = id;
    this.clubId = clubId;
    this.name = name;
    this.sport = sport;
    this.address = address;
    this.pricePerHour = Number(pricePerHour);
    this.isActive = isActive;
  }
}
