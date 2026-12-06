import { createContext, useCallback, useContext, useEffect, useState } from 'react';

/* ------------------------------------------------------------------ *
 * Componentes de interfaz reutilizables.
 * ------------------------------------------------------------------ */

const ToastContext = createContext(() => {});

/** Mensajes breves de confirmación o error al terminar cada operación. */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((message, type = 'success') => setToast({ message, type, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && <div key={toast.id} className={`toast toast-${toast.type}`} role="status">{toast.message}</div>}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Campo de formulario con etiqueta y mensaje de error. */
export function Field({ label, error, children, hint }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

/** CA-02.2: contraseña oculta con opción de verla. */
export function PasswordInput({ value, onChange, name, placeholder = '••••••••', autoComplete = 'current-password' }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input">
      <input type={visible ? 'text' : 'password'} name={name} value={value} onChange={onChange}
        placeholder={placeholder} autoComplete={autoComplete} maxLength={16} />
      <button type="button" className="ghost-icon" onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{visible ? '🙈' : '👁'}</button>
    </div>
  );
}

export function Modal({ title, children, onClose, actions }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()}>
        {title && <h3>{title}</h3>}
        <div className="modal-body">{children}</div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Volver', onConfirm, onCancel, danger, busy }) {
  return (
    <Modal title={title} onClose={onCancel} actions={<>
      <button className="btn btn-secondary" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
      <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
        {busy ? 'Procesando…' : confirmLabel}
      </button>
    </>}>
      <p>{message}</p>
    </Modal>
  );
}

export function ScreenHeader({ title, subtitle, onBack, right }) {
  return (
    <header className="screen-header">
      {onBack && <button className="back-button" onClick={onBack} aria-label="Regresar">←</button>}
      <div className="screen-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function EmptyState({ icon = '✦', title, children }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Loader({ text = 'Cargando…' }) {
  return <p className="loader">{text}</p>;
}

export function ErrorNotice({ message }) {
  return message ? <div className="notice notice-error">{message}</div> : null;
}
