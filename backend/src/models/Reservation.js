export class Reservation {
  constructor({ id, userId, courtId, startAt, endAt, status = 'pendiente', totalPrice }) {
    this.id = id;
    this.userId = userId;
    this.courtId = courtId;
    this.startAt = startAt;
    this.endAt = endAt;
    this.status = status;
    this.totalPrice = totalPrice == null ? null : Number(totalPrice);
  }
}
