import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DISCIPLINES } from '../data/disciplines.js';
import { dateTime } from '../utils/format.js';

/** Pestaña Inicio: accesos a Notificaciones, Partidos abiertos, Torneos y próxima reserva. */
export default function HomePage({ unread, onNavigate, onPickSport }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [next, setNext] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    api.listReservations()
      .then(res => {
        const upcoming = res.data
          .filter(r => r.status !== 'cancelada' && new Date(r.startAt) > new Date())
          .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
        setNext(upcoming[0] ?? null);
      })
      .catch(() => setNext(null));
  }, [isAuthenticated]);

  return (
    <div className="screen">
      <header className="home-header">
        <div>
          <div className="eyebrow">TU PRÓXIMO PARTIDO COMIENZA AQUÍ</div>
          <h1>{isAuthenticated ? `Hola, ${user.fullName.split(' ')[0]}` : 'Hola, visitante'}</h1>
          <p className="muted">⌖ Bogotá, Colombia</p>
        </div>
        {isAuthenticated && (
          <button className="bell" onClick={() => onNavigate('notificaciones')} aria-label={`Notificaciones (${unread} sin leer)`}>
            🔔{unread > 0 && <span className="bell-badge">{unread}</span>}
          </button>
        )}
      </header>

      {next && (
        <button className="card next-reservation" onClick={() => onNavigate('reservas')}>
          <span className="eyebrow">PRÓXIMA RESERVA</span>
          <strong>{next.courtName}</strong>
          <span className="muted small">{next.clubName} · {dateTime(next.startAt)}</span>
          <span className="small">{next.statusLabel}</span>
        </button>
      )}

      <div className="quick-grid">
        <button className="quick-card" onClick={() => onNavigate('explorar')}><span>⌕</span><strong>Reservar cancha</strong><small>Busca por sede o disciplina</small></button>
        <button className="quick-card" onClick={() => onNavigate('partidos')}><span>⚽</span><strong>Partidos abiertos</strong><small>Completa tu equipo</small></button>
        <button className="quick-card" onClick={() => onNavigate('torneos')}><span>🏆</span><strong>Torneos</strong><small>Premios y cupos</small></button>
        {isAuthenticated && <button className="quick-card" onClick={() => onNavigate('notificaciones')}><span>🔔</span><strong>Notificaciones</strong><small>{unread ? `${unread} sin leer` : 'Al día'}</small></button>}
        {isAdmin && <button className="quick-card admin" onClick={() => onNavigate('admin')}><span>⚙</span><strong>Panel del club</strong><small>Canchas y torneos</small></button>}
      </div>

      <section>
        <div className="section-heading"><h2>Disciplinas populares</h2><button className="link-button" onClick={() => onNavigate('explorar')}>Ver todas</button></div>
        <div className="chips-scroll">
          {DISCIPLINES.slice(0, 6).map(d => (
            <button key={d.slug} className="chip" onClick={() => onPickSport(d.name)}>{d.icon} {d.name}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
