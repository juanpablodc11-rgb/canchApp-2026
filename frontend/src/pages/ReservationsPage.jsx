import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { ConfirmDialog, EmptyState, ErrorNotice, Loader, ScreenHeader, useToast } from '../components/ui.jsx';
import { dateTime, money, time } from '../utils/format.js';

export const STATUS_CLASS = { pendiente: 'badge-warning', confirmada: 'badge-success', cancelada: 'badge-danger' };

/**
 * HU-11: ver y cancelar reservas.
 * CA-11.1 estados · CA-11.2 confirmación · CA-11.3 límite de 2 horas · CA-11.4 libera la franja.
 */
export default function ReservationsPage({ onExplore }) {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toCancel, setToCancel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('proximas');
  const toast = useToast();

  const load = useCallback(() => {
    setLoading(true);
    api.listReservations()
      .then(res => { setReservations(res.data); setError(''); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await api.cancelReservation(toCancel.id);
      toast(res.message);
      setToCancel(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
      setToCancel(null);
    } finally {
      setBusy(false);
    }
  };

  const now = Date.now();
  const upcoming = reservations.filter(r => r.status !== 'cancelada' && new Date(r.endAt).getTime() > now)
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const history = reservations.filter(r => !upcoming.includes(r));
  const list = filter === 'proximas' ? upcoming : history;

  return (
    <div className="screen">
      <ScreenHeader title="Mis reservas" subtitle="Organiza tu agenda de juego" />
      <div className="segmented">
        <button className={filter === 'proximas' ? 'active' : ''} onClick={() => setFilter('proximas')}>Próximas ({upcoming.length})</button>
        <button className={filter === 'historial' ? 'active' : ''} onClick={() => setFilter('historial')}>Historial ({history.length})</button>
      </div>
      <ErrorNotice message={error} />
      {loading && <Loader />}
      {!loading && !error && list.length === 0 && (
        <EmptyState icon="▦" title={filter === 'proximas' ? 'No tienes reservas próximas' : 'Aún no hay historial'}>
          <button className="btn btn-primary" onClick={onExplore}>Buscar una cancha</button>
        </EmptyState>
      )}
      {!loading && list.map(reservation => (
        <article className="card reservation-card" key={reservation.id}>
          <div className="reservation-head">
            <div>
              <h3>{reservation.courtName}</h3>
              <p className="muted small">{reservation.clubName} · {reservation.sport}</p>
            </div>
            <span className={`badge ${STATUS_CLASS[reservation.status]}`}>{reservation.statusLabel}</span>
          </div>
          <div className="reservation-meta">
            <span>📅 {dateTime(reservation.startAt)} – {time(reservation.endAt)}</span>
            <span>💵 {money(reservation.totalPrice)}</span>
          </div>
          {reservation.status !== 'cancelada' && new Date(reservation.endAt).getTime() > now && (
            <div className="reservation-actions">
              <button className="btn btn-small btn-danger-outline" disabled={!reservation.canCancel} onClick={() => setToCancel(reservation)}>
                Cancelar reserva
              </button>
              {!reservation.canCancel && <span className="muted small">Solo se puede cancelar hasta 2 horas antes del inicio.</span>}
            </div>
          )}
        </article>
      ))}

      {toCancel && (
        <ConfirmDialog
          title="Cancelar reserva"
          message="¿Seguro que quieres cancelar esta reserva?"
          confirmLabel="Sí, cancelar"
          cancelLabel="No"
          danger
          busy={busy}
          onConfirm={cancel}
          onCancel={() => setToCancel(null)}
        />
      )}
    </div>
  );
}
