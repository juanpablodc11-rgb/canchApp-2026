import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { EmptyState, ErrorNotice, Loader, ScreenHeader, useToast } from '../components/ui.jsx';
import { disciplineFor } from '../data/disciplines.js';
import { dateTime } from '../utils/format.js';

const LEVEL_CLASS = { Recreativo: 'badge-success', Intermedio: 'badge-warning', Avanzado: 'badge-danger' };

/** HU-13: partidos abiertos / bolsa de jugadores (CA-13.1 a CA-13.4). */
export default function MatchesPage({ onBack, onRequireAuth }) {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();

  const load = useCallback(() => {
    api.listMatches()
      .then(res => { setMatches(res.data); setError(''); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const join = async match => {
    if (!onRequireAuth('unirte a un partido')) return;
    setBusyId(match.id);
    try {
      const res = await api.joinMatch(match.id);
      setMatches(list => list.map(item => (item.id === match.id ? res.data : item)));
      toast(res.message);
    } catch (err) {
      toast(err.message, 'error');
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="screen">
      <ScreenHeader title="Partidos abiertos" subtitle="Únete a equipos a los que les faltan jugadores" onBack={onBack} />
      <ErrorNotice message={error} />
      {loading && <Loader />}
      {!loading && !error && matches.length === 0 && <EmptyState icon="⚽" title="No hay partidos abiertos por ahora" />}
      {matches.map(match => (
        <article className="card match-card" key={match.id}>
          <div className="match-head">
            <span className="match-sport"><span aria-hidden="true">{disciplineFor(match.sport).icon}</span> {match.sport}</span>
            <span className={`badge ${LEVEL_CLASS[match.skillLevel]}`}>{match.skillLevel}</span>
          </div>
          <h3>{match.clubName}</h3>
          <p className="muted small">⌖ {match.address}</p>
          <p className="small">📅 {dateTime(match.startsAt)}</p>
          <div className="match-foot">
            {match.isFull
              ? <span className="badge badge-muted">Completo</span>
              : <span className="badge badge-accent">Faltan {match.missingPlayers} {match.missingPlayers === 1 ? 'jugador' : 'jugadores'}</span>}
            {match.joinedByMe
              ? <button className="btn btn-small btn-secondary" disabled>Unido ✓</button>
              : <button className="btn btn-small btn-primary" disabled={match.isFull || busyId === match.id} onClick={() => join(match)}>
                  {match.isFull ? 'Completo' : busyId === match.id ? 'Uniendo…' : 'Unirme'}
                </button>}
          </div>
        </article>
      ))}
    </div>
  );
}
