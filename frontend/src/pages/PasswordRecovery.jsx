import { useState } from 'react';
import { api } from '../services/api.js';
import { Field, PasswordInput, ScreenHeader, useToast } from '../components/ui.jsx';
import { rules, validate } from '../utils/validators.js';

/** HU-05: solicitar el enlace de recuperación (CA-05.2, CA-05.3). */
export function ForgotPasswordPage({ onBack, onOpenResetLink }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async event => {
    event.preventDefault();
    const found = validate({ email }, { email: [rules.required, rules.email] });
    setError(found.email ?? '');
    if (found.email) return;
    setBusy(true);
    try {
      const res = await api.forgotPassword(email);
      setSent(res);
    } catch (err) {
      setError(err.fields?.email ?? err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <ScreenHeader title="Recuperar contraseña" subtitle="Te enviaremos un enlace a tu correo" onBack={onBack} />
      {sent ? (
        <div className="card">
          <div className="notice notice-success">{sent.message}</div>
          <p className="muted small">El enlace vence en 30 minutos.</p>
          {sent.data?.devResetUrl && (
            <div className="dev-box">
              <p className="small"><strong>Modo desarrollo:</strong> no hay servidor de correo configurado. Este es el enlace que se enviaría:</p>
              <button className="btn btn-secondary" onClick={() => onOpenResetLink(new URL(sent.data.devResetUrl).searchParams.get('resetToken'))}>
                Abrir enlace de recuperación
              </button>
            </div>
          )}
          <button className="btn btn-primary" onClick={onBack}>Volver al ingreso</button>
        </div>
      ) : (
        <form className="form card" onSubmit={submit} noValidate>
          <Field label="Correo electrónico" error={error}>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="usuario@dominio.com" />
          </Field>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Enviando…' : 'Enviar enlace'}</button>
        </form>
      )}
    </div>
  );
}

/** HU-05: crear la nueva contraseña desde el enlace (CA-05.4 a CA-05.6). */
export function ResetPasswordPage({ token, onDone }) {
  const [values, setValues] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const change = event => setValues(v => ({ ...v, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault();
    setGeneral('');
    const found = validate(values, {
      password: [rules.required, rules.password],
      confirmPassword: [rules.required, rules.matches('password')]
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.resetPassword({ token, ...values });
      toast(res.message); // "Contraseña actualizada"
      onDone();
    } catch (error) {
      setErrors(error.fields ?? {});
      if (!error.fields || !Object.keys(error.fields).length) setGeneral(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <ScreenHeader title="Nueva contraseña" subtitle="Usa entre 8 y 16 caracteres, con letras y números" onBack={onDone} />
      <form className="form card" onSubmit={submit} noValidate>
        <Field label="Nueva contraseña" error={errors.password}>
          <PasswordInput name="password" value={values.password} onChange={change} autoComplete="new-password" />
        </Field>
        <Field label="Confirmar contraseña" error={errors.confirmPassword}>
          <PasswordInput name="confirmPassword" value={values.confirmPassword} onChange={change} autoComplete="new-password" />
        </Field>
        {general && <div className="notice notice-error">{general}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </div>
  );
}
