import { useEffect, useState } from 'react';
import { getCourts } from './services/api.js';

const sports = ['Tenis','Pádel','Fútbol','Squash','Voleibol','Vóley playa','Simulador de golf','Bolirana','Yoga','Ping pong'];

export default function App() {
  const [tab, setTab] = useState('Explorar');
  const [search, setSearch] = useState('');
  const [courts, setCourts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getCourts(search)
      .then(data => { if (active) { setCourts(data); setError(''); } })
      .catch(() => { if (active) setError('No hay conexión con la API. Verifica que el backend y PostgreSQL estén ejecutándose.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search]);

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">C</span> Canch<span>App</span></a>
      <div className="location">⌖ <span>Bogotá, Colombia</span></div>
      <button className="avatar" aria-label="Perfil">JD</button>
    </header>

    <main>
      <section className="hero">
        <div className="eyebrow">TU PRÓXIMO PARTIDO COMIENZA AQUÍ</div>
        <h1>Encuentra tu cancha.<br/><span>Vive el juego.</span></h1>
        <p>Reserva espacios deportivos, conoce nuevos equipos y participa en torneos cerca de ti.</p>
        <div className="searchbar"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Busca por sede, barrio o ciudad..." /></div>
      </section>

      <nav className="tabs">
        {['Explorar','Reservas','Partidos','Torneos','Notificaciones'].map(item =>
          <button key={item} className={tab===item?'active':''} onClick={()=>setTab(item)}>{item}</button>
        )}
      </nav>

      {tab === 'Explorar' && <>
        <section className="section-heading"><div><div className="eyebrow">DESCUBRE Y JUEGA</div><h2>Explora disciplinas</h2></div><span className="muted">10 disciplinas</span></section>
        <div className="sports-grid">{sports.map((sport,i)=><button className={`sport-card sport-${i}`} key={sport} onClick={()=>setSearch(sport)}><span>{['🎾','🏓','⚽','🏸','🏐','🏖️','⛳','🎳','🧘','🏓'][i]}</span><strong>{sport}</strong></button>)}</div>
        <section className="section-heading courts-heading"><div><div className="eyebrow">RESERVA TU ESPACIO</div><h2>Canchas disponibles</h2></div><span className="muted">{courts.length} resultados</span></section>
        {loading && <p className="muted">Consultando canchas...</p>}
        {error && <div className="notice">{error}</div>}
        {!loading && !error && <div className="court-grid">{courts.map(c=><article className="court-card" key={c.id}><div className="court-image"><span>DEPORTE</span></div><div className="court-info"><div className="eyebrow">{c.sport}</div><h3>{c.name}</h3><p>⌖ {c.address || 'Bogotá, Colombia'}</p><div className="price">${Number(c.pricePerHour).toLocaleString('es-CO')} <small>/ hora</small></div><button className="primary" onClick={()=>setTab('Reservas')}>Ver disponibilidad</button></div></article>)}</div>}
      </>}

      {tab !== 'Explorar' && <section className="placeholder"><div className="placeholder-icon">✦</div><div className="eyebrow">CANCHAPP</div><h2>{tab}</h2><p>Este módulo está contemplado en las historias de usuario y se implementará en las siguientes iteraciones.</p><button className="secondary" onClick={()=>setTab('Explorar')}>Volver a explorar</button></section>}
    </main>
    <footer>CANCHAPP <span>·</span> Hecho para quienes viven el deporte.</footer>
  </div>;
}
