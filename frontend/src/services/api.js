const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export async function getCourts(search = '') {
  const response = await fetch(`${API_URL}/courts?search=${encodeURIComponent(search)}`);
  if (!response.ok) throw new Error('No fue posible consultar las canchas.');
  return (await response.json()).data;
}
