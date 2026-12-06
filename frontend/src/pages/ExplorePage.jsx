import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { DISCIPLINES } from '../data/disciplines.js';
import { EmptyState, ErrorNotice, Loader, Modal } from '../components/ui.jsx';
import { money } from '../utils/format.js';

/**
 * Pestaña Explorar (épica E2):
 * HU-07 catálogo de 10 disciplinas, HU-08 buscador por sede/barrio/ciudad,
 * HU-09 ordenamiento por cercanía con GPS.
 */
export default function ExplorePage({ initialSport = '', onReserve }) {
  const [search, setSearch] = useState('');
  const [sport, setSport] = useState(initialSport);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [location, setLocation] = useState({ status: 'off', coords: null });
  const [askPermission, setAskPermission] = useState(false);

  const text = search.trim();
  const searchTooShort = text.length === 1;

  // CA-08.2: los resultados se actualizan mientras el usuario escribe (con una pausa de 300 ms).
  useEffect(() => {
    if (searchTooShort) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api.exploreClubs({ search: text, sport, lat: location.coords?.latitude, lng: location.coords?.longitude })
        .then(res => { if (active) { setClubs(res.data); setError(''); } })
        .catch(err => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [text, sport, location.coords, searchTooShort]);

  // CA-09.2 / CA-09.3: se pide permiso; si se niega, la lista no se ordena y el buscador sigue disponible.
  const requestLocation = precision => {
    setAskPermission(false);
    if (precision === 'none') { setLocation({ status: 'denied', coords: null }); return; }
    if (!navigator.geolocation) { setLocation({ status: 'denied', coords: null }); return; }
    setLocation({ status: 'asking', coords: null });
    navigator.geolocation.getCurrentPosition(
      position => {
        let { latitude, longitude } = position.coords;
        if (precision === 'approximate') {
          latitude = Math.round(latitude * 100) / 100;
          longitude = Math.round(longitude * 100) / 100;
        }
        setLocation({ status: 'on', precision, coords: { latitude, longitude } });
      },
      () => setLocation({ status: 'denied', coords: null }),
      { enableHighAccuracy: precision === 'precise', timeout: 10000 }
    );
  };

  return (
    <div className="screen">
      <header className="explore-header">
        <div className="eyebrow">DESCUBRE Y JUEGA</div>
        <h1>Explorar</h1>
        <div className={`searchbar ${searchTooShort ? 'has-error' : ''}`}>
          <span aria-hidden="true">⌕</span>
          <input value={search} onChange={e => setSearch(e.target.value)} maxLength={50}
            placeholder="Busca sede, barrio o ciudad" aria-label="Buscar sede, barrio o ciudad" />
          {search && <button className="ghost-icon" onClick={() => setSearch('')} aria-label="Limpiar búsqueda">✕</button>}
        </div>
        {searchTooShort && <p className="field-error">Escribe al menos 2 caracteres</p>}
      </header>

      {location.status !== 'on' ? (
        <div className="location-banner">
          <div>
            <strong>Activa tu ubicación</strong>
            <p>{location.status === 'denied'
              ? 'Sin permiso de ubicación: la lista no se ordena por distancia.'
              : location.status === 'asking' ? 'Obteniendo tu ubicación…' : 'Descubre las canchas más cercanas a ti.'}</p>
          </div>
          <button className="btn btn-small btn-primary" onClick={() => setAskPermission(true)} disabled={location.status === 'asking'}>Activar</button>
        </div>
      ) : (
        <div className="location-banner active">
          <div>
            <strong>Ubicación {location.precision === 'precise' ? 'precisa' : 'aproximada'} activa</strong>
            <p>Sedes ordenadas de la más cercana a la más lejana.</p>
          </div>
          <button className="btn btn-small btn-secondary" onClick={() => setLocation({ status: 'off', coords: null })}>Quitar</button>
        </div>
      )}

      <section>
        <div className="section-heading">
          <h2>Disciplinas</h2>
          {sport ? <button className="chip active" onClick={() => setSport('')}>{sport} ✕</button> : <span className="muted small">{DISCIPLINES.length} disciplinas</span>}
        </div>
        <div className="sports-grid">
          {DISCIPLINES.map(discipline => (
            <button key={discipline.slug}
              className={`sport-card ${sport === discipline.name ? 'selected' : ''}`}
              style={{
                '--sport-color': discipline.color,
                backgroundImage: `linear-gradient(180deg, rgba(10,14,11,.05), rgba(10,14,11,.75)), url(/disciplinas/${discipline.slug}.jpg), linear-gradient(145deg, ${discipline.color}, #141a15)`
              }}
              onClick={() => setSport(current => (current === discipline.name ? '' : discipline.name))}
              aria-pressed={sport === discipline.name}>
              <span className="sport-icon" aria-hidden="true">{discipline.icon}</span>
              <span className="sport-label">{discipline.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="section-heading">
          <h2>{sport ? `Sedes con ${sport}` : 'Sedes y canchas'}</h2>
          {!loading && !error && <span className="muted small">{clubs.length} {clubs.length === 1 ? 'sede' : 'sedes'}</span>}
        </div>
        <ErrorNotice message={error} />
        {loading && <Loader text="Buscando canchas…" />}
        {!loading && !error && clubs.length === 0 && (
          <EmptyState icon="⌕" title="No encontramos canchas para tu búsqueda">
            <p className="muted small">Prueba con otra sede, barrio, ciudad o disciplina.</p>
          </EmptyState>
        )}
        {!loading && !error && clubs.map(club => (
          <article className="club-card" key={club.id}>
            <div className="club-head">
              <div>
                <h3>{club.name}</h3>
                <p className="muted small">⌖ {club.address} · {club.neighborhood}, {club.city}</p>
              </div>
              {club.distanceKm != null && <span className="distance">{club.distanceKm.toLocaleString('es-CO')} km</span>}
            </div>
            <ul className="court-list">
              {club.courts.map(court => (
                <li key={court.id}>
                  <div>
                    <strong>{court.name}</strong>
                    <span className="muted small">{court.sport} · {court.openTime} a {court.closeTime}</span>
                  </div>
                  <div className="court-actions">
                    <span className="price">{money(court.pricePerHour)}<small>/h</small></span>
                    <button className="btn btn-small btn-primary" onClick={() => onReserve(court.id)}>Reserva aquí</button>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      {askPermission && (
        <Modal title="¿Permitir que CanchApp acceda a tu ubicación?" onClose={() => setAskPermission(false)}>
          <p className="muted small">La usamos para mostrarte las sedes más cercanas. No la guardamos.</p>
          <div className="stack">
            <button className="btn btn-primary" onClick={() => requestLocation('precise')}>Ubicación precisa</button>
            <button className="btn btn-secondary" onClick={() => requestLocation('approximate')}>Ubicación aproximada</button>
            <button className="link-button" onClick={() => requestLocation('none')}>No permitir</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
