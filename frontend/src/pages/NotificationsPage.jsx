import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { EmptyState, ErrorNotice, Loader, ScreenHeader } from '../components/ui.jsx';
import { relativeTime } from '../utils/format.js';

/** Icono por nivel semántico (CA-12.1: check verde para reserva confirmada, alerta amarilla para pago pendiente). */
const ICONS = { success: '✓', warning: '!', danger: '✕', info: '%', accent: '🏆' };

/** HU-12: centro de notificaciones (CA-12.1 a CA-12.3). */
export default function NotificationsPage({ onBack, onRead }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listNotifications()
      .then(res => {
        setItems(res.data);
        if (res.unread) api.markNotificationsRead().then(onRead).catch(() => {});
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [onRead]);

  return (
    <div className="screen">
      <ScreenHeader title="Notificaciones" subtitle="Estado de tus reservas, pagos y torneos" onBack={onBack} />
      <ErrorNotice message={error} />
      {loading && <Loader />}
      {!loading && !error && items.length === 0 && <EmptyState icon="🔔" title="No tienes notificaciones" />}
      <div className="notification-list">
        {items.map(item => (
          <article key={item.id} className={`notification notification-${item.severity} ${item.isRead ? '' : 'unread'}`}>
            <div className="notification-icon" aria-hidden="true">{ICONS[item.severity]}</div>
            <div className="notification-body">
              <div className="notification-top">
                <strong>{item.title}</strong>
                <span className="muted small">{relativeTime(item.createdAt)}</span>
              </div>
              <p>{item.message}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
