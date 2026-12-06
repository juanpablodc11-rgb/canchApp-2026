import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { ConfirmDialog, EmptyState, ErrorNotice, Loader, ScreenHeader, useToast } from '../components/ui.jsx';
import { disciplineFor } from '../data/disciplines.js';
import { dateLong, money, time } from '../utils/format.js';

/** HU-14: listado de torneos e inscripción (CA-14.1 a CA-14.4). */
export default function TournamentsPage({ onBack, onRequireAuth }) {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api.listTournaments()
      .then(res => { setTournaments(res.data); setError(''); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  // CA-14.1: el botón flotante "Inscribirme" inicia el flujo de inscripción
  // (si no hay sesión, primero se pide iniciar sesión o registrarse).
  const startRegistration = () => {
    if (!onRequireAuth('inscribirte en un torneo')) return;
    setConfirming(true);
  };

  const register = async () => {
    setBusy(true);
    try {
      const res = await api.registerTournament(selected.id);
      setTournaments(list => list.map(item => (item.id === selected.id ? res.data : item)));
      setSelected(res.data);
      toast(res.message);
    } catch (err) {
      toast(err.message, 'error');
      load();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (selected) {
    const t = selected;
    return (
      <div className="screen">
        <ScreenHeader title={t.name} subtitle={`${t.clubName} · ${t.sport}`} onBack={() => setSelected(null)} />
        <div className="prize-hero">
          <span className="muted small">BOLSA DE PREMIOS</span>
          <strong>{money(t.prize)}</strong>
        </div>
        <div className="card detail-list">
          <div><span className="muted small">Fecha</span><strong>{dateLong(t.startsAt)} · {time(t.startsAt)}</strong></div>
          <div><span className="muted small">Sede</span><strong>{t.clubName}</strong></div>
          <div><span className="muted small">Dirección</span><strong>{t.address}</strong></div>
          <div><span className="muted small">Cupos</span><strong>{t.remainingSlots} de {t.capacity} disponibles</strong></div>
        </div>
        <div className="sticky-action">
          {t.registeredByMe
            ? <button className="btn btn-secondary" disabled>Inscrito ✓</button>
            : <button className="btn btn-primary fab" disabled={t.isFull} onClick={startRegistration}>{t.isFull ? 'Sin cupos' : 'Inscribirme'}</button>}
        </div>
        {confirming && (
          <ConfirmDialog title="Confirmar inscripción" busy={busy} confirmLabel="Inscribirme"
            message={`Te inscribirás en "${t.name}" el ${dateLong(t.startsAt)} en ${t.clubName}.`}
            onConfirm={register} onCancel={() => setConfirming(false)} />
        )}
      </div>
    );
  }

  return (
    <div className="screen">
      <ScreenHeader title="Torneos" subtitle="Campeonatos de los clubes de Bogotá" onBack={onBack} />
      <ErrorNotice message={error} />
      {loading && <Loader />}
      {!loading && !error && tournaments.length === 0 && <EmptyState icon="🏆" title="No hay torneos publicados" />}
      {tournaments.map(t => (
        <button className="card tournament-card" key={t.id} onClick={() => setSelected(t)}>
          <div className="tournament-prize">
            <span className="muted small">Premio</span>
            <strong>{money(t.prize)}</strong>
          </div>
          <div className="tournament-info">
            <h3><span aria-hidden="true">{disciplineFor(t.sport).icon}</span> {t.name}</h3>
            <p className="muted small">📅 {dateLong(t.startsAt)} · ⌖ {t.clubName}</p>
            <div className="tournament-tags">
              {t.isFull
                ? <span className="badge badge-muted">Sin cupos</span>
                : <span className="badge badge-accent">{t.remainingSlots} cupos restantes</span>}
              {t.registeredByMe && <span className="badge badge-success">Inscrito ✓</span>}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
