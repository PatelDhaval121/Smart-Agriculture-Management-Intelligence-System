import { useEffect, useState } from 'react';
import { api } from './api';
import { Localized, useI18n } from './i18n';

const localDate = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const localTime = () => {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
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
    <Localized><section className="panel records-panel">
      <h3>{title} ({records.length})</h3>
      {loading ? <p className="muted">Loading records…</p> : records.length === 0 ? (
        <p className="muted">{emptyMessage}</p>
      ) : (
        <div className="table-scroll">
          <table className="record-table">
            <thead><tr>{columns.map(column => <th key={column.label}>{column.label}</th>)}{(onEdit || onDelete) && <th>Actions</th>}</tr></thead>
            <tbody>{records.map(record => (
              <tr key={record.id}>
                {columns.map(column => <td key={column.label}>{column.render(record)}</td>)}
                {(onEdit || onDelete) && <td className="record-actions">
                  {onEdit && <button className="secondary" type="button" onClick={() => onEdit(record)}>Edit</button>}
                  {onDelete && <button className="danger-button" type="button" onClick={() => onDelete(record)}>Delete</button>}
                </td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section></Localized>
  );
}

function FarmerSelect({ farmers, value, onChange }) {
  return (
    <Localized><label>Farmer
      <select required value={value} onChange={onChange}>
        <option value="">Select a farmer</option>
        {farmers.map(farmer => <option key={farmer.id} value={farmer.id}>{farmer.full_name}</option>)}
      </select>
    </label></Localized>
  );
}

export function DiseaseDetectionModule({ onError }) {
  const [crop, setCrop] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const cropOptions = ['Rice', 'Wheat', 'Maize', 'Tomato', 'Potato', 'Cotton', 'Other'];

  function selectImage(event) {
    const file = event.target.files?.[0] || null;
    if (preview) URL.revokeObjectURL(preview);
    setImage(file);
    setPreview(file ? URL.createObjectURL(file) : '');
    setResult(null);
  }

  async function analyze(event) {
    event.preventDefault();
    if (!crop || !image) return;
    setBusy(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('crop', crop);
      formData.append('image', image);
      setResult(await api('/detect-disease/', { method: 'POST', body: formData }));
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized><section className="module-grid disease-detection">
      <section className="panel">
        <h3>Analyze a leaf photograph</h3>
        <p className="muted">Upload a clear image of one leaf in natural light.</p>
        <form className="module-form" onSubmit={analyze}>
          <label>Crop
            <select required value={crop} onChange={event => {
              setCrop(event.target.value);
              setResult(null);
            }}>
              <option value="">Select a crop</option>
              {cropOptions.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label>Leaf photograph
            <input
              required
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectImage}
            />
          </label>
          {preview && <img className="leaf-preview" src={preview} alt="Selected leaf preview" />}
          <button disabled={busy || !crop || !image}>
            {busy ? 'Analyzing photograph…' : 'Detect disease'}
          </button>
        </form>
        <p className="module-note">Maximum file size: 10 MB. JPG, PNG, and WebP images are accepted.</p>
      </section>

      <section className="panel">
        <h3>Prediction and treatment guidance</h3>
        {!result ? (
          <p className="muted">Select a crop and upload a photograph to see the analysis.</p>
        ) : (
          <div className="disease-result">
            <div className="disease-status">
              <span>VISUAL SCREENING RESULT</span>
              <b className={`confidence confidence-${result.status}`}>{result.visual_match_percent}% pattern match</b>
            </div>
            <h2>{result.predicted_disease}</h2>
            <p>{result.description}</p>
            <h4>Possible treatments</h4>
            <ul>
              {result.treatment.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
            <p className="field-hint">{result.warning}</p>
          </div>
        )}
      </section>
    </section></Localized>
  );
}

export function CropYieldModule({ onError }) {
  const [form, setForm] = useState({
    crop: '',
    area_acres: '',
    ph: '',
    temperature: '',
    rainfall: '',
    humidity: '',
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const set = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
    setResult(null);
  };

  async function predict(event) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const prediction = await api('/predict-yield/', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          area_acres: Number(form.area_acres),
          ph: Number(form.ph),
          temperature: Number(form.temperature),
          rainfall: Number(form.rainfall),
          humidity: Number(form.humidity),
        }),
      });
      setResult(prediction);
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized><div className="yield-module">
      <section className="panel">
        <h3>Enter farm and weather details</h3>
        <p className="muted">Provide crop, land area, soil pH, and current or seasonal weather values.</p>
        <form className="module-form yield-form" onSubmit={predict}>
          <label>Crop name<input required maxLength="100" value={form.crop} onChange={event => set('crop', event.target.value)} placeholder="e.g. Rice, Wheat, Maize" /></label>
          <label>Land area (acres)<input required type="number" min="0.01" max="100000" step="0.01" value={form.area_acres} onChange={event => set('area_acres', event.target.value)} /></label>
          <label>Soil pH<input required type="number" min="0" max="14" step="0.01" value={form.ph} onChange={event => set('ph', event.target.value)} /></label>
          <label>Temperature (°C)<input required type="number" min="-10" max="60" step="0.1" value={form.temperature} onChange={event => set('temperature', event.target.value)} /></label>
          <label>Rainfall (mm)<input required type="number" min="0" max="10000" step="0.1" value={form.rainfall} onChange={event => set('rainfall', event.target.value)} /></label>
          <label>Humidity (%)<input required type="number" min="0" max="100" step="0.1" value={form.humidity} onChange={event => set('humidity', event.target.value)} /></label>
          <button disabled={busy}>{busy ? 'Predicting…' : 'Predict crop yield'}</button>
        </form>
      </section>

      <section className="panel">
        <h3>Yield prediction</h3>
        {!result ? (
          <p className="muted">Submit farm details to view the estimated yield and production.</p>
        ) : (
          <div className="yield-result">
            <span className="pill">PROTOTYPE ESTIMATE · {result.crop}</span>
            <div className="yield-stats">
              <div><small>Expected production</small><strong>{result.expected_production_quintals.toLocaleString('en-IN')} quintals</strong></div>
              <div><small>Estimated yield</small><strong>{result.yield_quintals_per_acre} quintals / acre</strong></div>
            </div>
            <h4>Analysis</h4>
            <p>{result.analysis}</p>
            <p className="module-note">{result.warning}</p>
          </div>
        )}
      </section>
    </div></Localized>
  );
}

export function FertilizerRecommendationModule({ onError }) {
  const { records: lands, loading: loadingLands } = useCollection('/lands/', onError);
  const { records: crops, loading: loadingCrops } = useCollection('/crops/', onError);
  const [landId, setLandId] = useState('');
  const [cropId, setCropId] = useState('');
  const [form, setForm] = useState({ ph: '', nitrogen: '', phosphorus: '', potassium: '' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const selectedLand = lands.find(land => String(land.id) === landId);
  const landCrops = crops.filter(crop => String(crop.land) === landId);

  function chooseLand(value) {
    const land = lands.find(record => String(record.id) === value);
    setLandId(value);
    setCropId('');
    setForm(current => ({ ...current, ph: land?.soil_ph ?? '' }));
    setResult(null);
  }

  function set(key, value) {
    setForm(current => ({ ...current, [key]: value }));
    setResult(null);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const payload = {
        land: Number(landId),
        crop: Number(cropId),
        ph: Number(form.ph),
        nitrogen: form.nitrogen === '' ? null : Number(form.nitrogen),
        phosphorus: form.phosphorus === '' ? null : Number(form.phosphorus),
        potassium: form.potassium === '' ? null : Number(form.potassium),
      };
      setResult(await api('/recommend-fertilizer/', {
        method: 'POST',
        body: JSON.stringify(payload),
      }));
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized><div className="fertilizer-module">
      <section className="panel">
        <h3>Soil and crop details</h3>
        <p className="muted">Choose registered land and a crop recorded on that land.</p>
        {loadingLands || loadingCrops ? <p className="muted">Loading farm records…</p> : (
          <form className="module-form" onSubmit={submit}>
            <label>Registered land
              <select required value={landId} onChange={event => chooseLand(event.target.value)}>
                <option value="">Select land</option>
                {lands.map(land => <option key={land.id} value={land.id}>{land.name} · {land.farmer_name}</option>)}
              </select>
            </label>
            <label>Crop
              <select required value={cropId} disabled={!landId} onChange={event => {
                setCropId(event.target.value);
                setResult(null);
              }}>
                <option value="">Select a crop on this land</option>
                {landCrops.map(crop => <option key={crop.id} value={crop.id}>{crop.crop_name}</option>)}
              </select>
            </label>
            {landId && landCrops.length === 0 && <p className="field-hint">No crop is recorded for this land. Add a crop record in Crops first.</p>}
            <label>Soil pH
              <input required type="number" min="0" max="14" step="0.01" value={form.ph} onChange={event => set('ph', event.target.value)} />
            </label>
            {selectedLand?.soil_type && <p className="field-hint">Recorded soil type: {selectedLand.soil_type}</p>}
            <p className="module-note">Optional NPK values should come from a recent soil report in kg/ha. Leave blank if unavailable.</p>
            <label>Nitrogen (N, kg/ha)
              <input type="number" min="0" max="10000" step="0.1" value={form.nitrogen} onChange={event => set('nitrogen', event.target.value)} />
            </label>
            <label>Phosphorus (P, kg/ha)
              <input type="number" min="0" max="10000" step="0.1" value={form.phosphorus} onChange={event => set('phosphorus', event.target.value)} />
            </label>
            <label>Potassium (K, kg/ha)
              <input type="number" min="0" max="10000" step="0.1" value={form.potassium} onChange={event => set('potassium', event.target.value)} />
            </label>
            <button disabled={busy || !landId || !cropId}>{busy ? 'Preparing recommendation…' : 'Recommend fertilizer'}</button>
          </form>
        )}
      </section>

      <section className="panel">
        <h3>Fertilizer guidance</h3>
        {!result ? <p className="muted">Choose land and crop, then submit soil details to see guidance.</p> : (
          <div className="fertilizer-result">
            <span className="pill">{result.crop} · {result.land}</span>
            <p>Soil pH: <strong>{result.soil_ph}</strong></p>
            <h4>Reported nutrient status</h4>
            <div className="nutrient-status">
              {result.nutrient_status.map(item => (
                <div key={item.nutrient}><span>{item.nutrient}</span><strong>{item.status}</strong></div>
              ))}
            </div>
            <h4>Recommendations</h4>
            <ul>{result.recommendations.map((recommendation, index) => <li key={index}>{recommendation}</li>)}</ul>
            <p className="module-note">{result.warning}</p>
          </div>
        )}
      </section>
    </div></Localized>
  );
}

export function FarmingCalendarModule({ onError }) {
  const { language } = useI18n();
  const activities = useCollection('/activities/', onError);
  const { records: lands, loading: loadingLands } = useCollection('/lands/', onError);
  const { records: crops, loading: loadingCrops } = useCollection('/crops/', onError);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    land: '',
    crop: '',
    name: '',
    scheduled_date: localDate(),
    scheduled_time: localTime(),
    description: '',
  });
  const formCrops = crops.filter(crop => String(crop.land) === form.land);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const leadingDays = month.getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calendarCells = Array.from({ length: leadingDays + daysInMonth }, (_, index) => (
    index < leadingDays ? null : index - leadingDays + 1
  ));
  const locale = language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
  const monthTitle = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));

  function resetForm() {
    setEditingId(null);
    setForm({
      land: '',
      crop: '',
      name: '',
      scheduled_date: localDate(),
      scheduled_time: localTime(),
      description: '',
    });
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/activities/${editingId}/` : '/activities/', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({
          ...form,
          land: Number(form.land),
          crop: Number(form.crop),
        }),
      });
      resetForm();
      activities.refresh();
    } catch (error) {
      onError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function editActivity(activity) {
    setEditingId(activity.id);
    setForm({
      land: String(activity.land),
      crop: String(activity.crop),
      name: activity.name,
      scheduled_date: activity.scheduled_date,
      scheduled_time: activity.scheduled_time.slice(0, 5),
      description: activity.description || '',
    });
  }

  async function toggleCompleted(activity) {
    try {
      await api(`/activities/${activity.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !activity.completed }),
      });
      activities.refresh();
    } catch (error) {
      onError(error.message);
    }
  }

  const monthlyActivities = activities.records.filter(activity => activity.scheduled_date.startsWith(monthKey));

  return (
    <Localized><div className="calendar-module">
      <section className="panel">
        <div className="calendar-toolbar">
          <button type="button" className="secondary" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() - 1, 1))}>Previous</button>
          <h2>{monthTitle}</h2>
          <button type="button" className="secondary" onClick={() => setMonth(current => new Date(current.getFullYear(), current.getMonth() + 1, 1))}>Next</button>
        </div>
        {activities.loading ? <p className="muted">Loading activities…</p> : (
          <div className="calendar-scroll">
            <div className="calendar-grid">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div className="calendar-weekday" key={day}>{day}</div>
              ))}
              {calendarCells.map((day, index) => {
                if (!day) return <div className="calendar-day empty" key={`empty-${index}`} />;
                const dayKey = `${monthKey}-${String(day).padStart(2, '0')}`;
                const dayActivities = monthlyActivities.filter(activity => activity.scheduled_date === dayKey);
                return (
                  <div className={`calendar-day ${dayKey === localDate() ? 'today' : ''}`} key={dayKey}>
                    <span className="calendar-day-number">{day}</span>
                    <div className="calendar-day-activities">
                      {dayActivities.map(activity => (
                        <button
                          className={`calendar-event ${activity.completed ? 'completed' : ''}`}
                          key={activity.id}
                          type="button"
                          title={`${activity.scheduled_time.slice(0, 5)} · ${activity.name}`}
                          onClick={() => editActivity(activity)}
                        >
                          <b>{activity.scheduled_time.slice(0, 5)}</b> {activity.name}
                          <small>{activity.crop_name} · {activity.land_name}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {!activities.loading && monthlyActivities.length === 0 && <p className="muted">No activities scheduled this month.</p>}
      </section>

      <section className="module-grid">
        <section className="panel">
          <h3>{editingId ? 'Update farming activity' : 'Schedule an activity'}</h3>
          {loadingLands || loadingCrops ? <p className="muted">Loading farm records…</p> : lands.length === 0 ? (
            <p className="muted">Add a land record before scheduling an activity.</p>
          ) : (
            <form className="module-form" onSubmit={submit}>
              <label>Registered land
                <select required value={form.land} onChange={event => {
                  setForm(current => ({ ...current, land: event.target.value, crop: '' }));
                }}>
                  <option value="">Select land</option>
                  {lands.map(land => <option key={land.id} value={land.id}>{land.name} · {land.farmer_name}</option>)}
                </select>
              </label>
              <label>Crop
                <select required value={form.crop} disabled={!form.land} onChange={event => set('crop', event.target.value)}>
                  <option value="">Select a crop</option>
                  {formCrops.map(crop => <option key={crop.id} value={crop.id}>{crop.crop_name}</option>)}
                </select>
              </label>
              {form.land && formCrops.length === 0 && <p className="field-hint">No crop is recorded for this land. Add a crop record in Crops first.</p>}
              <label>Activity name<input required maxLength="150" value={form.name} onChange={event => set('name', event.target.value)} placeholder="e.g. Irrigation, fertilizer application" /></label>
              <label>Date<input required type="date" value={form.scheduled_date} onChange={event => set('scheduled_date', event.target.value)} /></label>
              <label>Time<input required type="time" value={form.scheduled_time} onChange={event => set('scheduled_time', event.target.value)} /></label>
              <label>Description<textarea rows="3" maxLength="5000" value={form.description} onChange={event => set('description', event.target.value)} /></label>
              <button disabled={saving || !form.land || !form.crop}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Schedule activity'}</button>
              {editingId && <button className="secondary" type="button" onClick={resetForm}>Cancel edit</button>}
            </form>
          )}
        </section>

        <section className="panel">
          <h3>Activities this month ({monthlyActivities.length})</h3>
          {activities.loading ? <p className="muted">Loading activities…</p> : monthlyActivities.length === 0 ? (
            <p className="muted">Scheduled activities will appear here.</p>
          ) : (
            <div className="list">
              {monthlyActivities.map(activity => (
                <div className="calendar-activity-row" key={activity.id}>
                  <div className={activity.completed ? 'activity-complete' : ''}>
                    <b>{activity.name}</b>
                    <small>{activity.scheduled_date} · {activity.scheduled_time.slice(0, 5)} · {activity.crop_name} · {activity.land_name}</small>
                    {activity.description && <small>{activity.description}</small>}
                  </div>
                  <div className="calendar-activity-actions">
                    <button className="secondary" type="button" onClick={() => toggleCompleted(activity)}>{activity.completed ? 'Undo complete' : 'Mark complete'}</button>
                    <button className="secondary" type="button" onClick={() => editActivity(activity)}>Edit</button>
                    <button className="danger-button" type="button" onClick={() => removeRecord('/activities/', activity, activity.name, onError, activities.refresh)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </div></Localized>
  );
}

export function AIRecommendationsModule({ farmers, onError }) {
  const { records: lands, loading: loadingLands } = useCollection('/lands/', onError);
  const { records: weatherRecords, loading: loadingWeather } = useCollection('/weather-records/', onError);
  const [farmerId, setFarmerId] = useState('');
  const [landId, setLandId] = useState('');
  const [weatherId, setWeatherId] = useState('');
  const [busy, setBusy] = useState(false);
  const [recommendation, setRecommendation] = useState(null);

  const selectedFarmer = farmers.find(farmer => String(farmer.id) === farmerId);
  const farmerLands = lands.filter(land => String(land.farmer) === farmerId);
  const selectedLand = farmerLands.find(land => String(land.id) === landId);
  const normalize = value => (value || '').trim().toLocaleLowerCase();
  const villageWeather = selectedFarmer
    ? weatherRecords.filter(record => normalize(record.location) === normalize(selectedFarmer.village))
    : [];
  const districtWeather = selectedFarmer
    ? weatherRecords.filter(record => normalize(record.district) === normalize(selectedFarmer.district))
    : [];
  const matchingWeather = villageWeather.length ? villageWeather : districtWeather;
  const weatherOptions = [...matchingWeather].sort((a, b) => b.recorded_on.localeCompare(a.recorded_on));
  const defaultWeatherId = weatherOptions[0] ? String(weatherOptions[0].id) : '';
  const selectedWeather = weatherOptions.find(record => String(record.id) === weatherId);
  const hasSoilPh = selectedLand?.soil_ph !== null && selectedLand?.soil_ph !== undefined && selectedLand?.soil_ph !== '';

  useEffect(() => {
    setWeatherId(defaultWeatherId);
    setRecommendation(null);
  }, [farmerId, defaultWeatherId]);

  async function recommend(event) {
    event.preventDefault();
    if (!selectedLand || !selectedWeather || !hasSoilPh) return;
    setBusy(true);
    setRecommendation(null);
    try {
      setRecommendation(await api('/recommend-crop/', {
        method: 'POST',
        body: JSON.stringify({
          ph: Number(selectedLand.soil_ph),
          temperature: Number(selectedWeather.temperature_c),
          humidity: Number(selectedWeather.humidity_percent),
          rainfall: Number(selectedWeather.rainfall_mm),
        }),
      }));
    } catch (error) { onError(error.message); }
    finally { setBusy(false); }
  }

  return (
    <Localized><section className="panel">
      <h3>Crop suitability demo</h3>
      <p className="muted">Choose a farmer and land. The latest saved weather observation for the farmer’s village (or district) is selected automatically.</p>
      <p className="module-note">This demo uses one saved weather observation, not seasonal rainfall data. Treat its crop suggestion as educational, not agronomic advice.</p>
      <form className="module-form recommendation-form" onSubmit={recommend}>
        <label>Farmer
          <select required value={farmerId} onChange={event => {
            setFarmerId(event.target.value);
            setLandId('');
            setRecommendation(null);
          }}>
            <option value="">Select a farmer</option>
            {farmers.map(farmer => <option key={farmer.id} value={farmer.id}>{farmer.full_name}</option>)}
          </select>
        </label>
        <label>Land
          <select required value={landId} disabled={!farmerId || loadingLands} onChange={event => {
            setLandId(event.target.value);
            setRecommendation(null);
          }}>
            <option value="">{loadingLands ? 'Loading land…' : 'Select land'}</option>
            {farmerLands.map(land => <option key={land.id} value={land.id}>{land.name}</option>)}
          </select>
        </label>
        <div className="recommendation-data">
          <span>Soil pH</span>
          <strong>{selectedLand?.soil_ph ?? '—'}</strong>
          {selectedLand && !hasSoilPh && <small>Add a soil-test pH to this land record before generating a recommendation.</small>}
        </div>
        <label>Saved weather
          <select required value={weatherId} disabled={!farmerId || loadingWeather || weatherOptions.length === 0} onChange={event => {
            setWeatherId(event.target.value);
            setRecommendation(null);
          }}>
            <option value="">{loadingWeather ? 'Loading weather…' : 'No matching saved weather'}</option>
            {weatherOptions.map(record => (
              <option key={record.id} value={record.id}>
                {record.recorded_on} · {record.location}{record.district ? `, ${record.district}` : ''}
              </option>
            ))}
          </select>
        </label>
        {selectedWeather && <div className="recommendation-data">
          <span>Temperature</span><strong>{selectedWeather.temperature_c} °C</strong>
          <span>Humidity</span><strong>{selectedWeather.humidity_percent}%</strong>
          <span>Rainfall</span><strong>{selectedWeather.rainfall_mm} mm</strong>
        </div>}
        {selectedFarmer && !loadingWeather && weatherOptions.length === 0 && (
          <p className="field-hint">No saved weather matches this farmer’s village or district. Add an observation in Weather first.</p>
        )}
        <button disabled={busy || !selectedLand || !hasSoilPh || !selectedWeather}>
          {busy ? 'Generating…' : 'Generate crop recommendation'}
        </button>
      </form>
      {recommendation && <div className="result">
        <span>DEMO RECOMMENDATION</span>
        <h2>{recommendation.recommended_crop}</h2>
        <p>{recommendation.explanation}</p>
        <small>{recommendation.warning}</small>
      </div>}
    </section></Localized>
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
    <Localized><section className="module-grid">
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
    </section></Localized>
  );
}

export function CropsModule({ farmers, onError }) {
  const { records, loading, refresh } = useCollection('/crops/', onError);
  const { records: lands, refresh: refreshLands } = useCollection('/lands/', onError);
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
    } catch (error) {
      const missingLand = Array.isArray(error.payload?.land)
        && error.payload.land.some(message => /Invalid pk .*object does not exist/.test(message));
      if (missingLand) {
        set('land', '');
        refreshLands();
        onError('The selected land no longer exists. The land list has been refreshed; choose an existing land and try again.');
      } else {
        onError(error.message);
      }
    }
    finally { setSaving(false); }
  }

  function edit(record) {
    setEditingId(record.id);
    setForm({ farmer: String(record.farmer), land: String(record.land), crop_name: record.crop_name, sowing_date: record.sowing_date || '', expected_harvest_date: record.expected_harvest_date || '', status: record.status, notes: record.notes });
  }

  return (
    <Localized><section className="module-grid">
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
    </section></Localized>
  );
}

export function FinanceModule({ farmers, onError }) {
  const finance = useCollection('/finance/', onError);
  const cropSummary = useCollection('/finance/crop-summary/', onError);
  const { records: lands } = useCollection('/lands/', onError);
  const { records: crops } = useCollection('/crops/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ farmer: '', land: '', crop: '', entry_type: 'expense', category: '', amount: '', entry_date: localDate(), description: '' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const farmerLands = lands.filter(land => String(land.farmer) === form.farmer);
  const farmerCrops = crops.filter(crop => (
    String(crop.farmer) === form.farmer && (!form.land || String(crop.land) === form.land)
  ));
  const refreshFinanceData = () => {
    finance.refresh();
    cropSummary.refresh();
  };
  const reset = () => {
    setForm({ farmer: '', land: '', crop: '', entry_type: 'expense', category: '', amount: '', entry_date: localDate(), description: '' });
    setEditingId(null);
  };

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/finance/${editingId}/` : '/finance/', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({
          ...form,
          farmer: Number(form.farmer),
          land: form.land ? Number(form.land) : null,
          crop: form.crop ? Number(form.crop) : null,
        }),
      });
      reset();
      refreshFinanceData();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function edit(record) {
    setEditingId(record.id);
    setForm({
      farmer: String(record.farmer),
      land: record.land ? String(record.land) : '',
      crop: record.crop ? String(record.crop) : '',
      entry_type: record.entry_type,
      category: record.category,
      amount: record.amount,
      entry_date: record.entry_date,
      description: record.description,
    });
  }

  return (
    <Localized><div className="finance-module">
      <section className="module-grid">
        <section className="panel">
          <h3>Add finance entry</h3>
          {farmers.length === 0 ? <p className="muted">Register a farmer before adding finance entries.</p> : (
            <form className="module-form" onSubmit={submit}>
              <FarmerSelect farmers={farmers} value={form.farmer} onChange={event => {
                setForm(current => ({ ...current, farmer: event.target.value, land: '', crop: '' }));
              }} />
              <label>Land (optional)<select value={form.land} disabled={!form.farmer} onChange={event => {
                setForm(current => ({ ...current, land: event.target.value, crop: '' }));
              }}>
                <option value="">Not linked to land</option>
                {farmerLands.map(land => <option key={land.id} value={land.id}>{land.name}</option>)}
              </select></label>
              <label>Crop (optional)<select value={form.crop} disabled={!form.farmer} onChange={event => {
                const crop = crops.find(record => String(record.id) === event.target.value);
                setForm(current => ({
                  ...current,
                  crop: event.target.value,
                  land: crop ? String(crop.land) : current.land,
                }));
              }}>
                <option value="">Not linked to crop</option>
                {farmerCrops.map(crop => <option key={crop.id} value={crop.id}>{crop.crop_name}</option>)}
              </select></label>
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
        <RecordList title="Finance entries" records={finance.records} loading={finance.loading} emptyMessage="No finance entries yet."
          columns={[
            { label: 'Date', render: record => record.entry_date },
            { label: 'Farmer', render: record => record.farmer_name || farmers.find(farmer => farmer.id === record.farmer)?.full_name || `#${record.farmer}` },
            { label: 'Type / category', render: record => `${record.entry_type} · ${record.category}` },
            { label: 'Land / crop', render: record => [record.land_name, record.crop_name].filter(Boolean).join(' · ') || '—' },
            { label: 'Amount', render: record => `₹${record.amount}` },
            { label: 'Description', render: record => record.description || '—' },
          ]}
          onEdit={edit}
          onDelete={record => removeRecord('/finance/', record, `${record.entry_type} entry`, onError, refreshFinanceData)} />
      </section>
      <div className="finance-report">
        <p className="module-note">Profit/loss = income − crop-linked expenses. ROI = profit/loss ÷ crop-linked expenses × 100. Land-only expenses are not allocated.</p>
        <RecordList title="Crop results" records={cropSummary.records} loading={cropSummary.loading} emptyMessage="No crop records yet."
          columns={[
            { label: 'Crop', render: record => record.crop_name },
            { label: 'Farmer', render: record => record.farmer_name },
            { label: 'Land', render: record => record.land_name },
            { label: 'Income', render: record => `₹${record.income}` },
            { label: 'Expenses', render: record => `₹${record.expenses}` },
            { label: 'Profit / loss', render: record => `₹${record.profit_loss}` },
            { label: 'ROI', render: record => record.roi_percent === null ? '—' : `${record.roi_percent}%` },
          ]}
        />
      </div>
    </div></Localized>
  );
}

export function WeatherModule({ onError, readOnly = false }) {
  const weather = useCollection('/weather-records/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [weatherForm, setWeatherForm] = useState({ location: '', district: '', recorded_on: localDate(), temperature_c: '', humidity_percent: '', rainfall_mm: '', source: '' });
  const setWeather = (key, value) => setWeatherForm(current => ({ ...current, [key]: value }));
  const resetWeather = () => {
    setWeatherForm({ location: '', district: '', recorded_on: localDate(), temperature_c: '', humidity_percent: '', rainfall_mm: '', source: '' });
    setEditingId(null);
  };

  async function submitWeather(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/weather-records/${editingId}/` : '/weather-records/', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(weatherForm) });
      resetWeather();
      weather.refresh();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function editWeather(record) {
    setEditingId(record.id);
    setWeatherForm({ location: record.location, district: record.district, recorded_on: record.recorded_on, temperature_c: record.temperature_c, humidity_percent: record.humidity_percent, rainfall_mm: record.rainfall_mm, source: record.source });
  }

  return (
    <Localized><div className="reference-module">
      <p className="module-note">{readOnly
        ? 'Weather observations are shared reference data maintained by an administrator.'
        : 'Enter locally observed weather. Live weather feeds are not connected.'}</p>
      {!readOnly && <section className="panel">
        <h3>Add weather observation</h3>
        <form className="module-form" onSubmit={submitWeather}>
          <label>Location<input required maxLength="150" value={weatherForm.location} onChange={event => setWeather('location', event.target.value)} /></label>
          <label>District<input maxLength="120" value={weatherForm.district} onChange={event => setWeather('district', event.target.value)} /></label>
          <label>Date<input required type="date" value={weatherForm.recorded_on} onChange={event => setWeather('recorded_on', event.target.value)} /></label>
          <label>Temperature (°C)<input required type="number" min="-100" max="70" step="0.01" value={weatherForm.temperature_c} onChange={event => setWeather('temperature_c', event.target.value)} /></label>
          <label>Humidity (%)<input required type="number" min="0" max="100" step="0.01" value={weatherForm.humidity_percent} onChange={event => setWeather('humidity_percent', event.target.value)} /></label>
          <label>Rainfall (mm)<input required type="number" min="0" max="999999.99" step="0.01" value={weatherForm.rainfall_mm} onChange={event => setWeather('rainfall_mm', event.target.value)} /></label>
          <label>Source<input maxLength="200" value={weatherForm.source} onChange={event => setWeather('source', event.target.value)} /></label>
          <button disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update observation' : 'Save observation'}</button>
          {editingId && <button className="secondary" type="button" onClick={resetWeather}>Cancel edit</button>}
        </form>
      </section>}
      <section className="panel">
        <RecordList title="Weather observations" records={weather.records} loading={weather.loading} emptyMessage="No weather observations yet."
          columns={[
            { label: 'Date / location', render: record => `${record.recorded_on} · ${record.location}${record.district ? `, ${record.district}` : ''}` },
            { label: 'Temperature', render: record => `${record.temperature_c} °C` },
            { label: 'Humidity', render: record => `${record.humidity_percent}%` },
            { label: 'Rainfall', render: record => `${record.rainfall_mm} mm` },
            { label: 'Source', render: record => record.source || '—' },
          ]}
          onEdit={readOnly ? undefined : editWeather}
          onDelete={readOnly ? undefined : record => removeRecord('/weather-records/', record, 'weather observation', onError, weather.refresh)} />
      </section>
    </div></Localized>
  );
}

export function MarketPricesModule({ onError, readOnly = false }) {
  const prices = useCollection('/market-prices/', onError);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [priceForm, setPriceForm] = useState({ crop_name: '', market_name: '', district: '', price_per_quintal: '', recorded_on: localDate(), source: '' });
  const setPrice = (key, value) => setPriceForm(current => ({ ...current, [key]: value }));
  const resetPrice = () => {
    setPriceForm({ crop_name: '', market_name: '', district: '', price_per_quintal: '', recorded_on: localDate(), source: '' });
    setEditingId(null);
  };

  async function submitPrice(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editingId ? `/market-prices/${editingId}/` : '/market-prices/', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(priceForm) });
      resetPrice();
      prices.refresh();
    } catch (error) { onError(error.message); }
    finally { setSaving(false); }
  }

  function editPrice(record) {
    setEditingId(record.id);
    setPriceForm({ crop_name: record.crop_name, market_name: record.market_name, district: record.district, price_per_quintal: record.price_per_quintal, recorded_on: record.recorded_on, source: record.source });
  }

  return (
    <Localized><div className="reference-module">
      <p className="module-note">{readOnly
        ? 'Market prices are shared reference data maintained by an administrator.'
        : 'Enter market prices manually. Live market feeds are not connected.'}</p>
      {!readOnly && <section className="panel">
        <h3>Add market price</h3>
        <form className="module-form" onSubmit={submitPrice}>
          <label>Crop<input required maxLength="100" value={priceForm.crop_name} onChange={event => setPrice('crop_name', event.target.value)} /></label>
          <label>Market<input required maxLength="150" value={priceForm.market_name} onChange={event => setPrice('market_name', event.target.value)} /></label>
          <label>District<input maxLength="120" value={priceForm.district} onChange={event => setPrice('district', event.target.value)} /></label>
          <label>Price (₹ / quintal)<input required type="number" min="0.01" max="99999999.99" step="0.01" value={priceForm.price_per_quintal} onChange={event => setPrice('price_per_quintal', event.target.value)} /></label>
          <label>Date<input required type="date" value={priceForm.recorded_on} onChange={event => setPrice('recorded_on', event.target.value)} /></label>
          <label>Source<input maxLength="200" value={priceForm.source} onChange={event => setPrice('source', event.target.value)} /></label>
          <button disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update market price' : 'Save market price'}</button>
          {editingId && <button className="secondary" type="button" onClick={resetPrice}>Cancel edit</button>}
        </form>
      </section>}
      <section className="panel">
        <RecordList title="Market prices" records={prices.records} loading={prices.loading} emptyMessage="No market prices yet."
          columns={[
            { label: 'Date', render: record => record.recorded_on },
            { label: 'Crop', render: record => record.crop_name },
            { label: 'Market', render: record => `${record.market_name}${record.district ? `, ${record.district}` : ''}` },
            { label: 'Price', render: record => `₹${record.price_per_quintal} / quintal` },
            { label: 'Source', render: record => record.source || '—' },
          ]}
          onEdit={readOnly ? undefined : editPrice}
          onDelete={readOnly ? undefined : record => removeRecord('/market-prices/', record, 'market price', onError, prices.refresh)} />
      </section>
    </div></Localized>
  );
}
