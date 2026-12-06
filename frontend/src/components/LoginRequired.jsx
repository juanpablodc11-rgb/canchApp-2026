import { Modal } from './ui.jsx';

/** CA-06.2: al intentar reservar, unirse o inscribirse sin cuenta se pide iniciar sesión o registrarse. */
export default function LoginRequired({ action = 'continuar', onClose, onGoToAuth }) {
  return (
    <Modal title="Necesitas una cuenta" onClose={onClose} actions={<>
      <button className="btn btn-secondary" onClick={() => onGoToAuth('register')}>Registrarme</button>
      <button className="btn btn-primary" onClick={() => onGoToAuth('login')}>Iniciar sesión</button>
    </>}>
      <p>Inicia sesión o regístrate para {action}.</p>
    </Modal>
  );
}
