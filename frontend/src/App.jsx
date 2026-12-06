import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { api } from './services/api.js';
import BottomNav from './components/BottomNav.jsx';
import LoginRequired from './components/LoginRequired.jsx';
import AuthPage from './pages/AuthPage.jsx';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordRecovery.jsx';
import HomePage from './pages/HomePage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import BookingPage from './pages/BookingPage.jsx';
import ReservationsPage from './pages/ReservationsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import MatchesPage from './pages/MatchesPage.jsx';
import TournamentsPage from './pages/TournamentsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

const TAB_IDS = ['inicio', 'explorar', 'reservas', 'perfil'];

/**
 * Componente raíz: decide qué pantalla mostrar.
 *  - Sin sesión ni modo visitante: pantalla de ingreso (Figura 1 del prototipo).
 *  - Con sesión o como visitante: pestañas inferiores + pantallas secundarias
 *    (Notificaciones, Partidos abiertos, Torneos, Reserva y Panel del club).
 */
export default function App() {
  const { isAuthenticated, isAdmin, guest, enterAsGuest, leaveGuest } = useAuth();
  const [tab, setTab] = useState('inicio');
  const [screen, setScreen] = useState(null); // { name, params }
  const [authMode, setAuthMode] = useState('login');
  const [authView, setAuthView] = useState('auth'); // auth | forgot | reset
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('resetToken'));
  const [loginPrompt, setLoginPrompt] = useState(null);
  const [exploreSport, setExploreSport] = useState('');
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(() => {
    if (!isAuthenticated) { setUnread(0); return; }
    api.listNotifications().then(res => setUnread(res.unread ?? 0)).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => { refreshUnread(); }, [refreshUnread, tab, screen]);

  // El enlace de recuperación (?resetToken=...) abre directamente la pantalla de nueva contraseña.
  useEffect(() => {
    if (resetToken) setAuthView('reset');
  }, [resetToken]);

  const goToAuth = mode => {
    setLoginPrompt(null);
    setScreen(null);
    setAuthMode(mode);
    setAuthView('auth');
    leaveGuest();
  };

  /** Devuelve true si hay sesión; si es visitante, muestra el aviso de CA-06.2. */
  const requireAuth = useCallback(action => {
    if (isAuthenticated) return true;
    setLoginPrompt(action);
    return false;
  }, [isAuthenticated]);

  const navigate = target => {
    if (TAB_IDS.includes(target)) { setScreen(null); setTab(target); return; }
    if (target === 'admin' && !isAdmin) return; // CA-15.4
    setScreen({ name: target });
  };

  const finishReset = () => {
    setResetToken(null);
    window.history.replaceState({}, '', window.location.pathname);
    setAuthView('auth');
    setAuthMode('login');
  };

  if (authView === 'reset' && resetToken) {
    return <div className="app"><ResetPasswordPage token={resetToken} onDone={finishReset} /></div>;
  }

  if (!isAuthenticated && !guest) {
    return (
      <div className="app">
        {authView === 'forgot'
          ? <ForgotPasswordPage onBack={() => setAuthView('auth')} onOpenResetLink={token => setResetToken(token)} />
          : <AuthPage key={authMode} initialMode={authMode}
              onAuthenticated={() => { setTab('inicio'); setScreen(null); }}
              onForgotPassword={() => setAuthView('forgot')}
              onExploreAsGuest={() => { enterAsGuest(); setTab('explorar'); }} />}
      </div>
    );
  }

  const back = () => setScreen(null);
  let content;
  if (screen?.name === 'reservar') {
    content = <BookingPage courtId={screen.params.courtId} onBack={back} onRequireAuth={requireAuth}
      onBooked={() => { setScreen(null); setTab('reservas'); }} />;
  } else if (screen?.name === 'notificaciones') {
    content = <NotificationsPage onBack={back} onRead={refreshUnread} />;
  } else if (screen?.name === 'partidos') {
    content = <MatchesPage onBack={back} onRequireAuth={requireAuth} />;
  } else if (screen?.name === 'torneos') {
    content = <TournamentsPage onBack={back} onRequireAuth={requireAuth} />;
  } else if (screen?.name === 'admin' && isAdmin) {
    content = <AdminPage onBack={back} />;
  } else if (tab === 'inicio') {
    content = <HomePage unread={unread} onNavigate={navigate}
      onPickSport={sport => { setExploreSport(sport); setTab('explorar'); }} />;
  } else if (tab === 'explorar') {
    content = <ExplorePage key={exploreSport} initialSport={exploreSport}
      onReserve={courtId => setScreen({ name: 'reservar', params: { courtId } })} />;
  } else if (tab === 'reservas') {
    content = isAuthenticated
      ? <ReservationsPage onExplore={() => setTab('explorar')} />
      : <ProfilePage onGoToAuth={goToAuth} onNavigate={navigate} />;
  } else {
    content = <ProfilePage onGoToAuth={goToAuth} onNavigate={navigate} />;
  }

  return (
    <div className="app">
      {guest && !isAuthenticated && (
        <div className="guest-bar">
          Estás explorando sin cuenta · <button className="link-button" onClick={() => goToAuth('login')}>Iniciar sesión</button>
        </div>
      )}
      <main className="app-content">{content}</main>
      <BottomNav active={tab} onChange={id => { setScreen(null); setTab(id); if (id !== 'explorar') setExploreSport(''); }} />
      {loginPrompt && <LoginRequired action={loginPrompt} onClose={() => setLoginPrompt(null)} onGoToAuth={goToAuth} />}
    </div>
  );
}
