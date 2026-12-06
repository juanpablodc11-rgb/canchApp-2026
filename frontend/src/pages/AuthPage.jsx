import { useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Modal, PasswordInput, useToast } from '../components/ui.jsx';
import { rules, validate } from '../utils/validators.js';

/**
 * Pantalla de ingreso y registro (épica E1):
 * HU-01 registro, HU-02 correo, HU-03 Google (simulado), HU-04 biometría (simulada),
 * HU-05 enlace "¿Olvidaste tu contraseña?" y HU-06 "Explorar sin cuenta".
 */
export default function AuthPage({ initialMode = 'login', onAuthenticated, onForgotPassword, onExploreAsGuest }) {
  const [mode, setMode] = useState(initialMode);
  const [showGoogle, setShowGoogle] = useState(false);
  const [showBiometric, setShowBiometric] = useState(false);
  const [notice, setNotice] = useState('');
  const { biometricDevice } = useAuth();

  return (
    <div className="auth-screen">
      <div className="auth-brand">
        <span className="brand-mark">C</span>
        <span className="brand-name">Canch<span>App</span></span>
      </div>
      <h1 className="auth-title">Encuentra tu cancha.<br /><span>Vive el juego.</span></h1>
      <p className="auth-subtitle">Reserva canchas en Bogotá, únete a partidos y participa en torneos.</p>

      <div className="segmented" role="tablist">
        <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setNotice(''); }}>Ingresar</button>
        <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setNotice(''); }}>Registrarse</button>
      </div>

      {notice && <div className="notice notice-error">{notice}</div>}

      {mode === 'login'
        ? <LoginForm onAuthenticated={onAuthenticated} onForgotPassword={onForgotPassword} />
        : <RegisterForm onAuthenticated={onAuthenticated} />}

      <div className="divider"><span>o</span></div>
      <button className="btn btn-outline" onClick={() => setShowGoogle(true)}>
        <span className="google-g">G</span> Continuar con Google
      </button>
      {/* CA-04.2: solo disponible si ya se activó la biometría en este dispositivo */}
      {biometricDevice && (
        <button className="btn btn-outline" onClick={() => setShowBiometric(true)}>
          <span aria-hidden="true">☝</span> Ingreso rápido con biometría
        </button>
      )}
      <button className="link-button explore-guest" onClick={onExploreAsGuest}>Explorar sin cuenta →</button>

      {showGoogle && (
        <GoogleDialog
          onClose={() => setShowGoogle(false)}
          onCancelled={() => { setShowGoogle(false); setNotice('No se completó el ingreso con Google'); }}
          onAuthenticated={onAuthenticated}
        />
      )}
      {showBiometric && (
        <BiometricDialog
          device={biometricDevice}
          onClose={() => setShowBiometric(false)}
          onFallback={message => { setShowBiometric(false); setMode('login'); setNotice(message); }}
          onAuthenticated={onAuthenticated}
        />
      )}
    </div>
  );
}

function useServerErrors() {
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState('');
  const apply = error => {
    setErrors(error.fields ?? {});
    setGeneral(Object.keys(error.fields ?? {}).length ? '' : error.message);
  };
  return { errors, setErrors, general, setGeneral, apply };
}

function LoginForm({ onAuthenticated, onForgotPassword }) {
  const [values, setValues] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const { errors, setErrors, general, setGeneral, apply } = useServerErrors();
  const { startSession } = useAuth();
  const toast = useToast();
  const change = event => setValues(v => ({ ...v, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    setGeneral('');
    const found = validate(values, { email: [rules.required, rules.email], password: [rules.required] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.login(values);
      startSession(res.data);
      toast(res.message);
      onAuthenticated();
    } catch (error) {
      apply(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Correo electrónico" error={errors.email}>
        <input type="email" name="email" value={values.email} onChange={change} placeholder="usuario@dominio.com" autoComplete="email" />
      </Field>
      <Field label="Contraseña" error={errors.password}>
        <PasswordInput name="password" value={values.password} onChange={change} />
      </Field>
      <button type="button" className="link-button align-right" onClick={onForgotPassword}>¿Olvidaste tu contraseña?</button>
      {general && <div className="notice notice-error">{general}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
  );
}

function RegisterForm({ onAuthenticated }) {
  const [values, setValues] = useState({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const { errors, setErrors, general, setGeneral, apply } = useServerErrors();
  const { startSession } = useAuth();
  const toast = useToast();
  const change = event => setValues(v => ({ ...v, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    setGeneral('');
    const found = validate(values, {
      fullName: [rules.required, rules.fullName],
      email: [rules.required, rules.email],
      password: [rules.required, rules.password],
      confirmPassword: [rules.required, rules.matches('password')]
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.register(values);
      startSession(res.data);
      toast(res.message); // "¡Cuenta creada con éxito!" (CA-01.7)
      onAuthenticated();
    } catch (error) {
      if (error.status === 409) setErrors({ email: error.message }); // CA-01.6
      else apply(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Nombre completo" error={errors.fullName}>
        <input name="fullName" value={values.fullName} onChange={change} placeholder="Tu nombre" maxLength={60} autoComplete="name" />
      </Field>
      <Field label="Correo electrónico" error={errors.email}>
        <input type="email" name="email" value={values.email} onChange={change} placeholder="usuario@dominio.com" autoComplete="email" />
      </Field>
      <Field label="Contraseña" error={errors.password} hint="8 a 16 caracteres, con letras y números">
        <PasswordInput name="password" value={values.password} onChange={change} autoComplete="new-password" />
      </Field>
      <Field label="Confirmar contraseña" error={errors.confirmPassword}>
        <PasswordInput name="confirmPassword" value={values.confirmPassword} onChange={change} autoComplete="new-password" />
      </Field>
      {general && <div className="notice notice-error">{general}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Creando cuenta…' : 'Registrarse'}</button>
    </form>
  );
}

/**
 * HU-03 (SIMULADO): representa el selector de cuentas de Google.
 * En producción se reemplaza por Google Identity Services (ver manual técnico).
 */
function GoogleDialog({ onClose, onCancelled, onAuthenticated }) {
  const [values, setValues] = useState({ fullName: '', email: '' });
  const [busy, setBusy] = useState(false);
  const { errors, setErrors, general, apply } = useServerErrors();
  const { startSession } = useAuth();
  const toast = useToast();
  const change = event => setValues(v => ({ ...v, [event.target.name]: event.target.value }));

  const authorize = async () => {
    const found = validate(values, { fullName: [rules.required, rules.fullName], email: [rules.required, rules.email] });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.loginWithGoogle(values);
      startSession(res.data);
      toast(res.message);
      onClose();
      onAuthenticated();
    } catch (error) {
      apply(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Continuar con Google" onClose={onCancelled} actions={<>
      <button className="btn btn-secondary" onClick={onCancelled} disabled={busy}>Cancelar</button>
      <button className="btn btn-primary" onClick={authorize} disabled={busy}>{busy ? 'Autorizando…' : 'Autorizar'}</button>
    </>}>
      <p className="muted small">Simulación del selector de cuentas de Google: CanchApp recibirá tu nombre y correo.</p>
      <div className="form">
        <Field label="Nombre de la cuenta" error={errors.fullName}>
          <input name="fullName" value={values.fullName} onChange={change} placeholder="Nombre Apellido" />
        </Field>
        <Field label="Correo de Google" error={errors.email}>
          <input name="email" type="email" value={values.email} onChange={change} placeholder="tucorreo@gmail.com" />
        </Field>
        {general && <div className="notice notice-error">{general}</div>}
      </div>
    </Modal>
  );
}

/**
 * HU-04 (SIMULADO): escaneo de huella. Tras 3 lecturas no reconocidas se pide
 * ingresar con correo y contraseña (CA-04.3).
 */
function BiometricDialog({ device, onClose, onFallback, onAuthenticated }) {
  const [failures, setFailures] = useState(0);
  const [state, setState] = useState('idle');
  const { startSession } = useAuth();
  const toast = useToast();
  const MAX_FAILURES = 3;

  const scan = recognized => {
    setState('scanning');
    setTimeout(async () => {
      if (!recognized) {
        const next = failures + 1;
        setFailures(next);
        setState('failed');
        if (next >= MAX_FAILURES) onFallback('No reconocimos tu huella. Ingresa con tu correo y contraseña.');
        return;
      }
      try {
        const res = await api.loginWithBiometric({ userId: device.userId, deviceKey: device.deviceKey });
        startSession(res.data);
        toast(res.message);
        onClose();
        onAuthenticated();
      } catch (error) {
        onFallback(error.message);
      }
    }, 900);
  };

  return (
    <Modal title="Ingreso rápido con biometría" onClose={onClose}>
      <div className="biometric">
        <div className={`fingerprint ${state}`} aria-hidden="true">☝</div>
        <p>
          {state === 'scanning' && 'Leyendo huella…'}
          {state === 'idle' && `Coloca tu dedo en el sensor, ${device.name?.split(' ')[0] ?? ''}.`}
          {state === 'failed' && `Huella no reconocida (${failures}/${MAX_FAILURES}). Intenta de nuevo.`}
        </p>
        <p className="muted small">Simulación del lector biométrico del dispositivo.</p>
        <div className="stack">
          <button className="btn btn-primary" onClick={() => scan(true)} disabled={state === 'scanning'}>Simular huella reconocida</button>
          <button className="btn btn-secondary" onClick={() => scan(false)} disabled={state === 'scanning'}>Simular huella no reconocida</button>
        </div>
      </div>
    </Modal>
  );
}
