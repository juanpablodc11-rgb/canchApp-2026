/** Barra de navegación inferior del prototipo: Inicio, Explorar, Reservas y Perfil. */
export const TABS = [
  { id: 'inicio', label: 'Inicio', icon: '⌂' },
  { id: 'explorar', label: 'Explorar', icon: '⌕' },
  { id: 'reservas', label: 'Reservas', icon: '▦' },
  { id: 'perfil', label: 'Perfil', icon: '◉' }
];

export default function BottomNav({ active, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {TABS.map(tab => (
        <button key={tab.id} className={active === tab.id ? 'active' : ''} onClick={() => onChange(tab.id)}
          aria-current={active === tab.id ? 'page' : undefined}>
          <span className="nav-icon" aria-hidden="true">{tab.icon}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
