import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { ConfirmDialog, ErrorNotice, Loader, ScreenHeader, useToast } from '../components/ui.jsx';
import { dateLong, dayLabel, isoDateInBogota, money } from '../utils/format.js';

/**
 * HU-10: consultar horarios disponibles y reservar.
 * CA-10.1 franjas ocupadas deshabilitadas · CA-10.2 sin fechas pasadas ·
 * CA-10.3 conflicto · CA-10.4 resumen · CA-10.5 confirmación.
 */
export default function BookingPage({ courtId, onBack, onRequireAuth, onBooked }) {
  const [court, setCourt] = useState(null);
  const [date, setDate] = useState(isoDateInBogota(0));
  const [slots, setSlots] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const toast = useToast();
  const minDate = isoDateInBogota(0);

  const loadSlots = useCallback(() => {
    setLoading(true);
    setSelected(null);
    api.getAvailability(courtId, date)
      .then(res => { setCourt(res.data.court); setSlots(res.data.slots); setError(''); })
      .catch(err => setError(err.fields?.date ?? err.message))
      .finally(() => setLoading(false));
  }, [courtId, date]);

  useEffect(() => { loadSlots(); }, [loadSlots]);

  const startReservation = () => {
    if (!onRequireAuth('reservar una cancha')) return;
    setConfirming(true);
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const res = await api.createReservation({ courtId, date, startTime: selected.start });
      setConfirming(false);
      setDone(res.data);
      toast(res.message);
    } catch (err) {
      setConfirming(false);
      setError(err.message); // "Este horario ya fue reservado. Elige otro"
      if (err.status === 409) loadSlots();
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="screen">
        <div className="success-screen">
          <div className="success-icon">✓</div>
          <h1>¡Reserva confirmada!</h1>
          <p>{done.courtName} · {done.clubName}</p>
          <p className="muted">{dateLong(done.startAt)} · {selected?.start ?? ''}</p>
          <div className="notice notice-warning">Pago pendiente: paga {money(done.totalPrice)} en efectivo en la sede.</div>
          <button className="btn btn-primary" onClick={onBooked}>Ver mis reservas</button>
          <button className="link-button" onClick={onBack}>Seguir explorando</button>
        </div>
      </div>
    );
  }

  const nextDays = Array.from({ length: 7 }, (_, i) => isoDateInBogota(i));

  return (
    <div className="screen">
      <ScreenHeader title={court?.name ?? 'Reservar'} subtitle={court ? `${court.clubName} · ${court.sport}` : ''} onBack={onBack} />

      {court && (
        <div className="card court-summary">
          <div><span className="muted small">Tarifa</span><strong>{money(court.pricePerHour)} / hora</strong></div>
          <div><span className="muted small">Horario</span><strong>{court.openTime} a {court.closeTime}</strong></div>
          <div><span className="muted small">Dirección</span><strong>{court.address}</strong></div>
        </div>
      )}

      <section>
        <div className="section-heading"><h2>Fecha</h2></div>
        <div className="day-chips">
          {nextDays.map(day => (
            <button key={day} className={`chip ${date === day ? 'active' : ''}`} onClick={() => setDate(day)}>{dayLabel(day)}</button>
          ))}
          <input type="date" className="date-input" value={date} min={minDate} aria-label="Elegir otra fecha"
            onChange={e => setDate(e.target.value || minDate)} />
        </div>
      </section>

      <section>
        <div className="section-heading">
          <h2>Franjas horarias</h2>
          <span className="legend"><i className="dot dot-free" /> Libre <i className="dot dot-busy" /> Ocupada</span>
        </div>
        <ErrorNotice message={error} />
        {loading ? <Loader text="Consultando disponibilidad…" /> : (
          <div className="slots-grid">
            {slots.map(slot => (
              <button key={slot.start} disabled={!slot.available}
                className={`slot ${selected?.start === slot.start ? 'selected' : ''} ${slot.reason ?? ''}`}
                onClick={() => setSelected(slot)}
                title={slot.reason === 'ocupada' ? 'Franja ocupada' : slot.reason === 'pasada' ? 'Hora pasada' : 'Disponible'}>
                {slot.start}
                {slot.reason === 'ocupada' && <small>Ocupada</small>}
              </button>
            ))}
            {!slots.length && !error && <p className="muted">No hay franjas para esta fecha.</p>}
          </div>
        )}
      </section>

      <div className="sticky-action">
        <button className="btn btn-primary" disabled={!selected} onClick={startReservation}>
          {selected ? `Reservar ${selected.start} · ${money(court?.pricePerHour)}` : 'Selecciona una franja'}
        </button>
      </div>

      {confirming && court && selected && (
        <ConfirmDialog
          title="Resumen de tu reserva"
          confirmLabel="Confirmar reserva"
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={confirm}
          message={(
            <span className="summary">
              <span><b>Sede</b>{court.clubName}</span>
              <span><b>Cancha</b>{court.name}</span>
              <span><b>Fecha</b>{dateLong(selected.startAt)}</span>
              <span><b>Hora</b>{selected.start} a {selected.end}</span>
              <span><b>Valor</b>{money(court.pricePerHour)}</span>
              <span><b>Pago</b>Efectivo en la sede</span>
            </span>
          )}
        />
      )}
    </div>
  );
}
