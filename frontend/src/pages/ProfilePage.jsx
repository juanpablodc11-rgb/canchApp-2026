import { useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, ScreenHeader, useToast } from '../components/ui.jsx';
import { initials } from '../utils/format.js';

/**
 * Pestaña Perfil: datos de la cuenta, activación de biometría en el dispositivo
 * (HU-04, CA-04.2), acceso al panel del club solo para administradores (CA-15.4)
 * y cierre de sesión.
 */
export default function ProfilePage({ onGoToAuth, onNavigate }) {
  const { user, isAuthenticated, isAdmin, logout, biometricDevice, saveBiometricDevice } = useAuth();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  if (!isAuthenticated) {
    return (
      <div className="screen">
        <ScreenHeader title="Perfil" />
        <EmptyState icon="◉" title="Estás explorando sin cuenta">
          <p className="muted small">Crea una cuenta para reservar, unirte a partidos e inscribirte en torneos.</p>
          <div className="stack">
            <button className="btn btn-primary" onClick={() => onGoToAuth('register')}>Registrarme</button>
            <button className="btn btn-secondary" onClick={() => onGoToAuth('login')}>Iniciar sesión</button>
          </div>
        </EmptyState>
      </div>
    );
  }

  const biometricHere = biometricDevice?.userId === user.id;

  const toggleBiometric = async () => {
    setBusy(true);
    try {
      if (biometricHere) {
        await api.disableBiometric();
        saveBiometricDevice(null);
        toast('Biometría desactivada');
      } else {
        const res = await api.enableBiometric();
        saveBiometricDevice({ userId: user.id, deviceKey: res.data.deviceKey, name: user.fullName });
        toast(res.message);
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <ScreenHeader title="Perfil" />
      <div className="card profile-card">
        <div className="avatar-big">{initials(user.fullName)}</div>
        <div>
          <h2>{user.fullName}</h2>
          <p className="muted small">{user.email}</p>
          <span className={`badge ${isAdmin ? 'badge-accent' : 'badge-success'}`}>{isAdmin ? 'Administrador de club' : 'Deportista'}</span>
        </div>
      </div>

      <div className="card settings">
        <div className="setting-row">
          <div>
            <strong>Ingreso rápido con biometría</strong>
            <p className="muted small">{biometricHere ? 'Activa en este dispositivo.' : 'Ingresa con tu huella sin escribir la contraseña.'}</p>
          </div>
          <button className={`switch ${biometricHere ? 'on' : ''}`} role="switch" aria-checked={biometricHere} onClick={toggleBiometric} disabled={busy}>
            <span />
          </button>
        </div>
        <button className="setting-link" onClick={() => onNavigate('notificaciones')}>🔔 Notificaciones</button>
        <button className="setting-link" onClick={() => onNavigate('reservas')}>▦ Mis reservas</button>
        {isAdmin && <button className="setting-link" onClick={() => onNavigate('admin')}>⚙ Panel del club</button>}
      </div>

      <button className="btn btn-danger-outline" onClick={logout}>Cerrar sesión</button>
    </div>
  );
}
