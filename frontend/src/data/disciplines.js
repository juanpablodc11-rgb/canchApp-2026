/**
 * Las 10 disciplinas de RF3. Cada tarjeta usa la foto public/disciplinas/<slug>.jpg
 * si existe; mientras tanto se muestra un fondo de color propio de la disciplina.
 */
export const DISCIPLINES = [
  { name: 'Tenis', slug: 'tenis', icon: '🎾', color: '#3f6b2a' },
  { name: 'Pádel', slug: 'padel', icon: '🏸', color: '#1f5c7a' },
  { name: 'Fútbol', slug: 'futbol', icon: '⚽', color: '#2d6b3c' },
  { name: 'Squash', slug: 'squash', icon: '🟠', color: '#7a4b1f' },
  { name: 'Voleibol', slug: 'voleibol', icon: '🏐', color: '#5b3f7a' },
  { name: 'Vóley playa', slug: 'voley-playa', icon: '🏖️', color: '#8a6a2a' },
  { name: 'Simulador de golf', slug: 'golf', icon: '⛳', color: '#2a6b5c' },
  { name: 'Bolirana', slug: 'bolirana', icon: '🎯', color: '#7a2a3f' },
  { name: 'Yoga', slug: 'yoga', icon: '🧘', color: '#6b2a6b' },
  { name: 'Ping pong', slug: 'ping-pong', icon: '🏓', color: '#2a3f7a' }
];

export const SPORTS = DISCIPLINES.map(discipline => discipline.name);

export const disciplineFor = sport => DISCIPLINES.find(discipline => discipline.name === sport) ?? DISCIPLINES[0];
