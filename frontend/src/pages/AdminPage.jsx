import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { EmptyState, ErrorNotice, Field, Loader, ScreenHeader, useToast } from '../components/ui.jsx';
import { SPORTS } from '../data/disciplines.js';
import { dateTime, isoDateInBogota, money } from '../utils/format.js';
import { STATUS_CLASS } from './ReservationsPage.jsx';

/**
 * Panel del administrador del club (épica E6, RF8).
 * HU-15 registrar / actualizar canchas · HU-16 crear torneos ·
 * gestión de reservas de sus sedes (registro del pago en efectivo).
 */
export default function AdminPage({ onBack }) {
  const [tab, setTab] = useState('canchas');
  const [clubs, setClubs] = useState([]);

  useEffect(() => { api.adminClubs().then(res => setClubs(res.data)).catch(() => setClubs([])); }, []);

  return (
    <div className="screen">
      <ScreenHeader title="Panel del club" subtitle="Canchas, torneos y reservas de tus sedes" onBack={onBack} />
      <div className="segmented">
        <button className={tab === 'canchas' ? 'active' : ''} onClick={() => setTab('canchas')}>Canchas</button>
        <button className={tab === 'torneos' ? 'active' : ''} onClick={() => setTab('torneos')}>Torneos</button>
        <button className={tab === 'reservas' ? 'active' : ''} onClick={() => setTab('reservas')}>Reservas</button>
      </div>
      {tab === 'canchas' && <CourtsAdmin clubs={clubs} />}
      {tab === 'torneos' && <TournamentsAdmin clubs={clubs} />}
      {tab === 'reservas' && <ReservationsAdmin />}
    </div>
  );
}

const emptyCourt = clubs => ({ name: '', sport: '', clubId: clubs[0]?.id ?? '', openTime: '06:00', closeTime: '22:00', pricePerHour: '' });

function CourtsAdmin({ clubs }) {
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api.adminCourts().then(res => setCourts(res.data)).catch(err => setGeneral(err.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const change = event => setForm(f => ({ ...f, [event.target.name]: event.target.value }));
  const open = court => {
    setErrors({}); setGeneral('');
    setEditingId(court?.id ?? null);
    setForm(court
      ? { name: court.name, sport: court.sport, clubId: court.clubId, openTime: court.openTime, closeTime: court.closeTime, pricePerHour: court.pricePerHour }
      : emptyCourt(clubs));
  };

  const save = async event => {
    event.preventDefault();
    // CA-15.1 / CA-15.2: validación previa en el cliente; el backend valida de nuevo.
    const found = {};
    for (const key of ['name', 'sport', 'clubId', 'openTime', 'closeTime', 'pricePerHour']) {
      if (String(form[key] ?? '').trim() === '') found[key] = 'Este campo es obligatorio';
    }
    if (!found.pricePerHour && !(Number(form.pricePerHour) > 0)) found.pricePerHour = 'La tarifa debe ser un número mayor que cero';
    if (!found.closeTime && form.closeTime <= form.openTime) found.closeTime = 'La hora de cierre debe ser posterior a la de apertura';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = { ...form, clubId: Number(form.clubId), pricePerHour: Number(form.pricePerHour) };
      const res = editingId ? await api.updateCourt(editingId, payload) : await api.createCourt(payload);
      toast(res.message); // "Cancha guardada" (CA-15.5)
      setForm(null);
      load();
    } catch (err) {
      if (err.status === 409) setErrors({ name: err.message }); // CA-15.3
      else { setErrors(err.fields ?? {}); if (!err.fields || !Object.keys(err.fields).length) setGeneral(err.message); }
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async court => {
    try {
      const res = await api.updateCourt(court.id, { isActive: !court.isActive });
      toast(res.message);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (form) {
    return (
      <form className="form card" onSubmit={save} noValidate>
        <h3>{editingId ? 'Editar cancha' : 'Registrar cancha'}</h3>
        <Field label="Nombre de la cancha" error={errors.name}>
          <input name="name" value={form.name} onChange={change} maxLength={100} placeholder="Ej. Cancha 4 - Pádel" />
        </Field>
        <Field label="Disciplina" error={errors.sport}>
          <select name="sport" value={form.sport} onChange={change}>
            <option value="">Selecciona…</option>
            {SPORTS.map(sport => <option key={sport}>{sport}</option>)}
          </select>
        </Field>
        <Field label="Sede" error={errors.clubId}>
          <select name="clubId" value={form.clubId} onChange={change} disabled={Boolean(editingId)}>
            <option value="">Selecciona…</option>
            {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
          </select>
        </Field>
        <div className="form-row">
          <Field label="Abre" error={errors.openTime}><input type="time" name="openTime" value={form.openTime} onChange={change} step="3600" /></Field>
          <Field label="Cierra" error={errors.closeTime}><input type="time" name="closeTime" value={form.closeTime} onChange={change} step="3600" /></Field>
        </div>
        <Field label="Tarifa por hora (COP)" error={errors.pricePerHour}>
          <input type="number" name="pricePerHour" value={form.pricePerHour} onChange={change} min="1" step="1000" placeholder="80000" />
        </Field>
        <ErrorNotice message={general} />
        <div className="form-row">
          <button type="button" className="btn btn-secondary" onClick={() => setForm(null)} disabled={busy}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    );
  }

  return (
    <>
      <button className="btn btn-primary" onClick={() => open(null)} disabled={!clubs.length}>+ Registrar cancha</button>
      <ErrorNotice message={general} />
      {loading && <Loader />}
      {!loading && courts.length === 0 && <EmptyState icon="🏟" title="Aún no registras canchas" />}
      {courts.map(court => (
        <article className="card admin-row" key={court.id}>
          <div>
            <strong>{court.name}</strong>
            <p className="muted small">{court.clubName} · {court.sport} · {court.openTime}–{court.closeTime}</p>
            <p className="small">{money(court.pricePerHour)} / hora {!court.isActive && <span className="badge badge-muted">Inactiva</span>}</p>
          </div>
          <div className="stack-inline">
            <button className="btn btn-small btn-secondary" onClick={() => open(court)}>Editar</button>
            <button className="btn btn-small btn-outline" onClick={() => toggleActive(court)}>{court.isActive ? 'Desactivar' : 'Activar'}</button>
          </div>
        </article>
      ))}
    </>
  );
}

function TournamentsAdmin({ clubs }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api.adminTournaments().then(res => setItems(res.data)).catch(err => setGeneral(err.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const change = event => setForm(f => ({ ...f, [event.target.name]: event.target.value }));

  const save = async event => {
    event.preventDefault();
    // CA-16.1 / CA-16.2
    const found = {};
    for (const key of ['name', 'sport', 'startsAt', 'clubId', 'prize', 'capacity']) {
      if (String(form[key] ?? '').trim() === '') found[key] = 'Este campo es obligatorio';
    }
    const capacity = Number(form.capacity);
    if (!found.capacity && !(Number.isInteger(capacity) && capacity >= 2 && capacity <= 64)) found.capacity = 'Los cupos deben ser un número entero entre 2 y 64';
    if (!found.startsAt && new Date(`${form.startsAt}:00-05:00`) <= new Date()) found.startsAt = 'La fecha del torneo debe ser posterior a la actual';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await api.createTournament({ ...form, clubId: Number(form.clubId), prize: Number(form.prize), capacity });
      toast(res.message);
      setForm(null);
      load();
    } catch (err) {
      setErrors(err.fields ?? {});
      if (!err.fields || !Object.keys(err.fields).length) setGeneral(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (form) {
    return (
      <form className="form card" onSubmit={save} noValidate>
        <h3>Crear torneo</h3>
        <Field label="Nombre del torneo" error={errors.name}><input name="name" value={form.name} onChange={change} maxLength={120} placeholder="Ej. Copa Nocturna de Pádel" /></Field>
        <Field label="Disciplina" error={errors.sport}>
          <select name="sport" value={form.sport} onChange={change}>
            <option value="">Selecciona…</option>
            {SPORTS.map(sport => <option key={sport}>{sport}</option>)}
          </select>
        </Field>
        <Field label="Sede" error={errors.clubId}>
          <select name="clubId" value={form.clubId} onChange={change}>
            <option value="">Selecciona…</option>
            {clubs.map(club => <option key={club.id} value={club.id}>{club.name}</option>)}
          </select>
        </Field>
        <Field label="Fecha y hora de inicio" error={errors.startsAt}>
          <input type="datetime-local" name="startsAt" value={form.startsAt} onChange={change} min={`${isoDateInBogota(0)}T00:00`} />
        </Field>
        <div className="form-row">
          <Field label="Premio (COP)" error={errors.prize}><input type="number" name="prize" value={form.prize} onChange={change} min="0" step="10000" /></Field>
          <Field label="Cupos (2 a 64)" error={errors.capacity}><input type="number" name="capacity" value={form.capacity} onChange={change} min="2" max="64" step="1" /></Field>
        </div>
        <ErrorNotice message={general} />
        <div className="form-row">
          <button type="button" className="btn btn-secondary" onClick={() => setForm(null)} disabled={busy}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Publicando…' : 'Publicar torneo'}</button>
        </div>
      </form>
    );
  }

  return (
    <>
      <button className="btn btn-primary" disabled={!clubs.length}
        onClick={() => { setErrors({}); setGeneral(''); setForm({ name: '', sport: '', clubId: clubs[0]?.id ?? '', startsAt: '', prize: '', capacity: '' }); }}>
        + Crear torneo
      </button>
      <ErrorNotice message={general} />
      {loading && <Loader />}
      {!loading && items.length === 0 && <EmptyState icon="🏆" title="Aún no creas torneos" />}
      {items.map(t => (
        <article className="card admin-row" key={t.id}>
          <div>
            <strong>{t.name}</strong>
            <p className="muted small">{t.clubName} · {t.sport} · {dateTime(t.startsAt)}</p>
            <p className="small">Premio {money(t.prize)} · {t.registeredCount}/{t.capacity} inscritos</p>
          </div>
        </article>
      ))}
    </>
  );
}

function ReservationsAdmin() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();

  const load = useCallback(() => {
    api.adminReservations().then(res => setItems(res.data)).catch(err => setError(err.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const pay = async reservation => {
    try {
      const res = await api.registerPayment(reservation.id);
      toast(res.message);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <ErrorNotice message={error} />
      {loading && <Loader />}
      {!loading && items.length === 0 && <EmptyState icon="▦" title="Tus sedes aún no tienen reservas" />}
      {items.map(r => (
        <article className="card admin-row" key={r.id}>
          <div>
            <strong>{r.courtName}</strong>
            <p className="muted small">{r.userName} · {dateTime(r.startAt)}</p>
            <p className="small">{money(r.totalPrice)} <span className={`badge ${STATUS_CLASS[r.status]}`}>{r.statusLabel}</span></p>
          </div>
          {r.status === 'pendiente' && <button className="btn btn-small btn-primary" onClick={() => pay(r)}>Registrar pago</button>}
        </article>
      ))}
    </>
  );
}
