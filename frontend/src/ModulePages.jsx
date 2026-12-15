import { useEffect, useState } from 'react';
import { api } from './api';

const localDate = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

function useCollection(path, onError) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api(path)
      .then(data => { if (active) setRecords(data); })
      .catch(error => { if (active) onError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, revision, onError]);

  return { records, loading, refresh: () => setRevision(value => value + 1) };
}

async function removeRecord(path, record, label, onError, refresh, warning = '') {
  if (!window.confirm(`Delete ${label}? ${warning}${warning ? ' ' : ''}This cannot be undone.`)) return;
  try {
    await api(`${path}${record.id}/`, { method: 'DELETE' });
    refresh();
  } catch (error) {
    onError(error.message);
  }
}

function RecordList({ title, records, loading, columns, emptyMessage, onEdit, onDelete }) {
  return (
    <section className="panel records-panel">
      <h3>{title} ({records.length})</h3>
      {loading ? <p className="muted">Loading records…</p> : records.length === 0 ? (
        <p className="muted">{emptyMessage}</p>
      ) : (
        <div className="table-scroll">
          <table className="record-table">
            <thead><tr>{columns.map(column => <th key={column.label}>{column.label}</th>)}<th>Actions</th></tr></thead>
            <tbody>{records.map(record => (
              <tr key={record.id}>
                {columns.map(column => <td key={column.label}>{column.render(record)}</td>)}
                <td className="record-actions">
                  {onEdit && <button className="secondary" type="button" onClick={() => onEdit(record)}>Edit</button>}
                  <button className="danger-button" type="button" onClick={() => onDelete(record)}>Delete</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function FarmerSelect({ farmers, value, onChange }) {
  return (
    <label>Farmer
      <select required value={value} onChange={onChange}>
        <option value="">Select a farmer</option>
        {farmers.map(farmer => <option key={farmer.id} value={farmer.id}>{farmer.full_name}</option>)}
      </select>
    </label>
  );
}

export function LandModule({ farmers, onError }) {
  const { records, loading, refresh } = useCollection('/lands/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ farmer: '', name: '', area_acres: '', soil_type: '', soil_ph: '', irrigation_source: '' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const reset = () => {
    setForm({ farmer: '', name: '', area_acres: '', soil_type: '', soil_ph: '', irrigation_source: '' });
    setEditingId(null);
  };

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/lands/${editingId}/` : '/lands/', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify({ ...form, farmer: Number(form.farmer), soil_ph: form.soil_ph || null }) });
      reset();
      refresh();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function edit(record) {
    setEditingId(record.id);
    setForm({ farmer: String(record.farmer), name: record.name, area_acres: record.area_acres, soil_type: record.soil_type, soil_ph: record.soil_ph || '', irrigation_source: record.irrigation_source });
  }

  return (
    <section className="module-grid">
      <section className="panel">
        <h3>Add land record</h3>
        {farmers.length === 0 ? <p className="muted">Register a farmer before adding land.</p> : (
          <form className="module-form" onSubmit={submit}>
            <FarmerSelect farmers={farmers} value={form.farmer} onChange={event => set('farmer', event.target.value)} />
            <label>Land name<input required maxLength="120" value={form.name} onChange={event => set('name', event.target.value)} /></label>
            <label>Area (acres)<input required type="number" min="0.01" max="999999.99" step="0.01" value={form.area_acres} onChange={event => set('area_acres', event.target.value)} /></label>
            <label>Soil type<input maxLength="80" value={form.soil_type} onChange={event => set('soil_type', event.target.value)} /></label>
            <label>Soil pH<input type="number" min="0" max="14" step="0.01" value={form.soil_ph} onChange={event => set('soil_ph', event.target.value)} /></label>
            <label>Irrigation source<input maxLength="100" value={form.irrigation_source} onChange={event => set('irrigation_source', event.target.value)} /></label>
            <button disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update land' : 'Save land'}</button>
            {editingId && <button className="secondary" type="button" onClick={reset}>Cancel edit</button>}
          </form>
        )}
      </section>
      <RecordList title="Land records" records={records} loading={loading} emptyMessage="No land records yet."
        columns={[
          { label: 'Land', render: record => record.name },
          { label: 'Farmer', render: record => record.farmer_name },
          { label: 'Area', render: record => `${record.area_acres} acres` },
          { label: 'Soil / pH', render: record => [record.soil_type, record.soil_ph].filter(Boolean).join(' · ') || '—' },
        ]}
        onEdit={edit}
        onDelete={record => removeRecord('/lands/', record, record.name, onError, refresh, 'Its crop records will also be deleted.')} />
    </section>
  );
}

export function CropsModule({ farmers, onError }) {
  const { records, loading, refresh } = useCollection('/crops/', onError);
  const { records: lands } = useCollection('/lands/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ farmer: '', land: '', crop_name: '', sowing_date: '', expected_harvest_date: '', status: 'planned', notes: '' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const farmerLands = lands.filter(land => String(land.farmer) === form.farmer);
  const reset = () => {
    setForm({ farmer: '', land: '', crop_name: '', sowing_date: '', expected_harvest_date: '', status: 'planned', notes: '' });
    setEditingId(null);
  };

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/crops/${editingId}/` : '/crops/', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify({ ...form, farmer: Number(form.farmer), land: Number(form.land), sowing_date: form.sowing_date || null, expected_harvest_date: form.expected_harvest_date || null }) });
      reset();
      refresh();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function edit(record) {
    setEditingId(record.id);
    setForm({ farmer: String(record.farmer), land: String(record.land), crop_name: record.crop_name, sowing_date: record.sowing_date || '', expected_harvest_date: record.expected_harvest_date || '', status: record.status, notes: record.notes });
  }

  return (
    <section className="module-grid">
      <section className="panel">
        <h3>Add crop record</h3>
        {farmers.length === 0 ? <p className="muted">Register a farmer before adding crops.</p> : (
          <form className="module-form" onSubmit={submit}>
            <FarmerSelect farmers={farmers} value={form.farmer} onChange={event => setForm(current => ({ ...current, farmer: event.target.value, land: '' }))} />
            <label>Land<select required value={form.land} onChange={event => set('land', event.target.value)} disabled={!form.farmer}>
              <option value="">Select land</option>
              {farmerLands.map(land => <option key={land.id} value={land.id}>{land.name}</option>)}
            </select></label>
            <label>Crop name<input required maxLength="100" value={form.crop_name} onChange={event => set('crop_name', event.target.value)} /></label>
            <label>Sowing date<input type="date" value={form.sowing_date} onChange={event => set('sowing_date', event.target.value)} /></label>
            <label>Expected harvest date<input type="date" min={form.sowing_date || undefined} value={form.expected_harvest_date} onChange={event => set('expected_harvest_date', event.target.value)} /></label>
            <label>Status<select value={form.status} onChange={event => set('status', event.target.value)}>
              <option value="planned">Planned</option><option value="growing">Growing</option><option value="harvested">Harvested</option>
            </select></label>
            <label>Notes<textarea rows="3" maxLength="2000" value={form.notes} onChange={event => set('notes', event.target.value)} /></label>
            <button disabled={saving || farmerLands.length === 0}>{saving ? 'Saving…' : editingId ? 'Update crop' : 'Save crop'}</button>
            {editingId && <button className="secondary" type="button" onClick={reset}>Cancel edit</button>}
            {form.farmer && farmerLands.length === 0 && <p className="field-hint">Add land for this farmer before recording a crop.</p>}
          </form>
        )}
      </section>
      <RecordList title="Crop records" records={records} loading={loading} emptyMessage="No crop records yet."
        columns={[
          { label: 'Crop', render: record => record.crop_name },
          { label: 'Farmer', render: record => record.farmer_name },
          { label: 'Land', render: record => lands.find(land => land.id === record.land)?.name || `#${record.land}` },
          { label: 'Dates', render: record => [record.sowing_date, record.expected_harvest_date].filter(Boolean).join(' → ') || '—' },
          { label: 'Status', render: record => record.status },
        ]}
        onEdit={edit}
        onDelete={record => removeRecord('/crops/', record, record.crop_name, onError, refresh)} />
    </section>
  );
}

export function FinanceModule({ farmers, onError }) {
  const { records, loading, refresh } = useCollection('/finance/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ farmer: '', entry_type: 'expense', category: '', amount: '', entry_date: localDate(), description: '' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const reset = () => {
    setForm({ farmer: '', entry_type: 'expense', category: '', amount: '', entry_date: localDate(), description: '' });
    setEditingId(null);
  };

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/finance/${editingId}/` : '/finance/', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify({ ...form, farmer: Number(form.farmer) }) });
      reset();
      refresh();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function edit(record) {
    setEditingId(record.id);
    setForm({ farmer: String(record.farmer), entry_type: record.entry_type, category: record.category, amount: record.amount, entry_date: record.entry_date, description: record.description });
  }

  return (
    <section className="module-grid">
      <section className="panel">
        <h3>Add finance entry</h3>
        {farmers.length === 0 ? <p className="muted">Register a farmer before adding finance entries.</p> : (
          <form className="module-form" onSubmit={submit}>
            <FarmerSelect farmers={farmers} value={form.farmer} onChange={event => set('farmer', event.target.value)} />
            <label>Type<select value={form.entry_type} onChange={event => set('entry_type', event.target.value)}>
              <option value="expense">Expense</option><option value="income">Income</option>
            </select></label>
            <label>Category<input required maxLength="100" value={form.category} onChange={event => set('category', event.target.value)} /></label>
            <label>Amount (₹)<input required type="number" min="0.01" max="9999999999.99" step="0.01" value={form.amount} onChange={event => set('amount', event.target.value)} /></label>
            <label>Date<input required type="date" value={form.entry_date} onChange={event => set('entry_date', event.target.value)} /></label>
            <label>Description<textarea rows="3" maxLength="2000" value={form.description} onChange={event => set('description', event.target.value)} /></label>
            <button disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update entry' : 'Save entry'}</button>
            {editingId && <button className="secondary" type="button" onClick={reset}>Cancel edit</button>}
          </form>
        )}
      </section>
      <RecordList title="Finance entries" records={records} loading={loading} emptyMessage="No finance entries yet."
        columns={[
          { label: 'Date', render: record => record.entry_date },
          { label: 'Farmer', render: record => farmers.find(farmer => farmer.id === record.farmer)?.full_name || `#${record.farmer}` },
          { label: 'Type / category', render: record => `${record.entry_type} · ${record.category}` },
          { label: 'Amount', render: record => `₹${record.amount}` },
          { label: 'Description', render: record => record.description || '—' },
        ]}
        onEdit={edit}
        onDelete={record => removeRecord('/finance/', record, `${record.entry_type} entry`, onError, refresh)} />
    </section>
  );
}

export function WeatherModule({ onError }) {
  const weather = useCollection('/weather-records/', onError);
  const prices = useCollection('/market-prices/', onError);
  const [savingWeather, setSavingWeather] = useState(false);
  const [savingPrice, setSavingPrice] = useState(false);
  const [editingWeatherId, setEditingWeatherId] = useState(null);
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [weatherForm, setWeatherForm] = useState({ location: '', district: '', recorded_on: localDate(), temperature_c: '', humidity_percent: '', rainfall_mm: '', source: '' });
  const [priceForm, setPriceForm] = useState({ crop_name: '', market_name: '', district: '', price_per_quintal: '', recorded_on: localDate(), source: '' });
  const setWeather = (key, value) => setWeatherForm(current => ({ ...current, [key]: value }));
  const setPrice = (key, value) => setPriceForm(current => ({ ...current, [key]: value }));
  const resetWeather = () => {
    setWeatherForm({ location: '', district: '', recorded_on: localDate(), temperature_c: '', humidity_percent: '', rainfall_mm: '', source: '' });
    setEditingWeatherId(null);
  };
  const resetPrice = () => {
    setPriceForm({ crop_name: '', market_name: '', district: '', price_per_quintal: '', recorded_on: localDate(), source: '' });
    setEditingPriceId(null);
  };

  async function submitWeather(event) {
    event.preventDefault();
    setSavingWeather(true);
    try {
      await api(editingWeatherId ? `/weather-records/${editingWeatherId}/` : '/weather-records/', { method: editingWeatherId ? 'PATCH' : 'POST', body: JSON.stringify(weatherForm) });
      resetWeather();
      weather.refresh();
    } catch (error) { onError(error.message); }
    finally { setSavingWeather(false); }
  }

  async function submitPrice(event) {
    event.preventDefault();
    setSavingPrice(true);
    try {
      await api(editingPriceId ? `/market-prices/${editingPriceId}/` : '/market-prices/', { method: editingPriceId ? 'PATCH' : 'POST', body: JSON.stringify(priceForm) });
      resetPrice();
      prices.refresh();
    } catch (error) { onError(error.message); }
    finally { setSavingPrice(false); }
  }

  function editWeather(record) {
    setEditingWeatherId(record.id);
    setWeatherForm({ location: record.location, district: record.district, recorded_on: record.recorded_on, temperature_c: record.temperature_c, humidity_percent: record.humidity_percent, rainfall_mm: record.rainfall_mm, source: record.source });
  }

  function editPrice(record) {
    setEditingPriceId(record.id);
    setPriceForm({ crop_name: record.crop_name, market_name: record.market_name, district: record.district, price_per_quintal: record.price_per_quintal, recorded_on: record.recorded_on, source: record.source });
  }

  return (
    <div className="weather-module">
      <p className="module-note">Enter locally observed weather and market data. Live weather or market feeds are not connected.</p>
      <section className="module-grid weather-forms">
        <section className="panel">
          <h3>Add weather observation</h3>
          <form className="module-form" onSubmit={submitWeather}>
            <label>Location<input required maxLength="150" value={weatherForm.location} onChange={event => setWeather('location', event.target.value)} /></label>
            <label>District<input maxLength="120" value={weatherForm.district} onChange={event => setWeather('district', event.target.value)} /></label>
            <label>Date<input required type="date" value={weatherForm.recorded_on} onChange={event => setWeather('recorded_on', event.target.value)} /></label>
            <label>Temperature (°C)<input required type="number" min="-100" max="70" step="0.01" value={weatherForm.temperature_c} onChange={event => setWeather('temperature_c', event.target.value)} /></label>
            <label>Humidity (%)<input required type="number" min="0" max="100" step="0.01" value={weatherForm.humidity_percent} onChange={event => setWeather('humidity_percent', event.target.value)} /></label>
            <label>Rainfall (mm)<input required type="number" min="0" max="999999.99" step="0.01" value={weatherForm.rainfall_mm} onChange={event => setWeather('rainfall_mm', event.target.value)} /></label>
            <label>Source<input maxLength="200" value={weatherForm.source} onChange={event => setWeather('source', event.target.value)} /></label>
            <button disabled={savingWeather}>{savingWeather ? 'Saving…' : editingWeatherId ? 'Update observation' : 'Save observation'}</button>
            {editingWeatherId && <button className="secondary" type="button" onClick={resetWeather}>Cancel edit</button>}
          </form>
        </section>
        <section className="panel">
          <h3>Add market price</h3>
          <form className="module-form" onSubmit={submitPrice}>
            <label>Crop<input required maxLength="100" value={priceForm.crop_name} onChange={event => setPrice('crop_name', event.target.value)} /></label>
            <label>Market<input required maxLength="150" value={priceForm.market_name} onChange={event => setPrice('market_name', event.target.value)} /></label>
            <label>District<input maxLength="120" value={priceForm.district} onChange={event => setPrice('district', event.target.value)} /></label>
            <label>Price (₹ / quintal)<input required type="number" min="0.01" max="99999999.99" step="0.01" value={priceForm.price_per_quintal} onChange={event => setPrice('price_per_quintal', event.target.value)} /></label>
            <label>Date<input required type="date" value={priceForm.recorded_on} onChange={event => setPrice('recorded_on', event.target.value)} /></label>
            <label>Source<input maxLength="200" value={priceForm.source} onChange={event => setPrice('source', event.target.value)} /></label>
            <button disabled={savingPrice}>{savingPrice ? 'Saving…' : editingPriceId ? 'Update market price' : 'Save market price'}</button>
            {editingPriceId && <button className="secondary" type="button" onClick={resetPrice}>Cancel edit</button>}
          </form>
        </section>
      </section>
      <section className="module-grid weather-lists">
        <RecordList title="Weather observations" records={weather.records} loading={weather.loading} emptyMessage="No weather observations yet."
          columns={[
            { label: 'Date / location', render: record => `${record.recorded_on} · ${record.location}${record.district ? `, ${record.district}` : ''}` },
            { label: 'Temperature', render: record => `${record.temperature_c} °C` },
            { label: 'Humidity', render: record => `${record.humidity_percent}%` },
            { label: 'Rainfall', render: record => `${record.rainfall_mm} mm` },
            { label: 'Source', render: record => record.source || '—' },
          ]}
          onEdit={editWeather}
          onDelete={record => removeRecord('/weather-records/', record, 'weather observation', onError, weather.refresh)} />
        <RecordList title="Market prices" records={prices.records} loading={prices.loading} emptyMessage="No market prices yet."
          columns={[
            { label: 'Date', render: record => record.recorded_on },
            { label: 'Crop', render: record => record.crop_name },
            { label: 'Market', render: record => `${record.market_name}${record.district ? `, ${record.district}` : ''}` },
            { label: 'Price', render: record => `₹${record.price_per_quintal} / quintal` },
            { label: 'Source', render: record => record.source || '—' },
          ]}
          onEdit={editPrice}
          onDelete={record => removeRecord('/market-prices/', record, 'market price', onError, prices.refresh)} />
      </section>
    </div>
  );
}
