import { BaseController } from './BaseController.js';
import { ClubService } from '../services/ClubService.js';
import { CourtService } from '../services/CourtService.js';
import { TournamentService } from '../services/TournamentService.js';
import { ReservationService } from '../services/ReservationService.js';

/**
 * Panel del administrador del club (épica E6: HU-15 y HU-16, RF8).
 * Todas sus rutas exigen el rol admin_club (CA-15.4).
 */
export class AdminController extends BaseController {
  constructor({
    clubs = new ClubService(), courts = new CourtService(),
    tournaments = new TournamentService(), reservations = new ReservationService()
  } = {}) {
    super();
    this.clubs = clubs;
    this.courts = courts;
    this.tournaments = tournaments;
    this.reservations = reservations;
  }

  async listClubs(req, res) {
    this.ok(res, await this.clubs.listForAdmin(req.user.id));
  }

  async listCourts(req, res) {
    this.ok(res, await this.courts.listForAdmin(req.user.id));
  }

  async createCourt(req, res) {
    this.created(res, await this.courts.create(req.user.id, req.body ?? {}), 'Cancha guardada');
  }

  async updateCourt(req, res) {
    const court = await this.courts.update(req.user.id, req.params.id, req.body ?? {});
    res.json({ data: court, message: 'Cancha actualizada' });
  }

  async listTournaments(req, res) {
    this.ok(res, await this.tournaments.listForAdmin(req.user.id));
  }

  async createTournament(req, res) {
    this.created(res, await this.tournaments.create(req.user.id, req.body ?? {}), 'Torneo publicado');
  }

  async listReservations(req, res) {
    this.ok(res, await this.reservations.listForClubAdmin(req.user.id));
  }

  async registerPayment(req, res) {
    const reservation = await this.reservations.registerPayment(req.user.id, req.params.id);
    res.json({ data: reservation, message: 'Pago registrado' });
  }
}
