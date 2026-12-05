export class User {
  constructor({ id, fullName, email, role = 'deportista', createdAt = null }) {
    this.id = id;
    this.fullName = fullName;
    this.email = email;
    this.role = role;
    this.createdAt = createdAt;
  }
}
