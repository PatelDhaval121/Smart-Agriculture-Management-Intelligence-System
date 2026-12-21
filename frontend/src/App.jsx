import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Sprout, LayoutDashboard, Users, Map, Wheat, Wallet, CloudSun, Brain, TrendingDown, TrendingUp, ScanLine, BarChart3, Leaf, CalendarDays, Bell } from 'lucide-react';
import { api, clearAuthToken } from './api';
import AuthPage from './AuthPage';
import { AIRecommendationsModule, CropYieldModule, CropsModule, DiseaseDetectionModule, FertilizerRecommendationModule, FarmingCalendarModule, FinanceModule, LandModule, MarketPricesModule, WeatherModule } from './ModulePages';
import { LanguageSelect, Localized } from './i18n';

const DashboardCropProfitChart = lazy(() => import('./DashboardCropProfitChart'));
const DashboardAnalyticsCharts = lazy(() => import('./DashboardAnalyticsCharts'));
const formatCurrency = value => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function NotificationsPanel({ notifications, onMarkRead, limit, onViewAll }) {
  const [expandedId, setExpandedId] = useState(null);
  const visibleNotifications = Number.isInteger(limit)
    ? notifications.slice(0, limit)
    : notifications;
  const unreadCount = notifications.filter(notification => !notification.is_read).length;

  return (
    <Localized><section className="panel notification-panel">
      <div className="panel-head">
        <div><h3>Notifications {unreadCount > 0 && <span className="notification-count">{unreadCount} unread</span>}</h3>
          <p>Activity reminders and weather advisories for your farm.</p></div>
        {onViewAll && notifications.length > visibleNotifications.length && (
          <button className="secondary" type="button" onClick={onViewAll}>View all</button>
        )}
      </div>
      <p className="module-note">Alerts refresh when the dashboard loads: incomplete activities due today or tomorrow, plus same-day local weather readings at 40 °C or 50 mm rainfall. Inventory alerts need an inventory module, which SAMIS does not currently have.</p>
      {visibleNotifications.length === 0 ? <p className="muted">No notifications at this time.</p> : (
        <div className="notification-list">
          {visibleNotifications.map(notification => (
            <article className={`notification-item ${notification.is_read ? 'read' : 'unread'}`} key={notification.id}>
              <div className="notification-heading">
                <button className="notification-title" type="button" onClick={() => {
                  setExpandedId(current => current === notification.id ? null : notification.id);
                }}>
                  {notification.title}
                </button>
                <time>{new Date(notification.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time>
              </div>
              {expandedId === notification.id && <p>{notification.message}</p>}
              {!notification.is_read && (
                <button className="secondary notification-read-button" type="button" onClick={() => onMarkRead(notification)}>
                  Mark as read
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section></Localized>
  );
}

const nav = [
  ['Dashboard', LayoutDashboard], ['Farmers', Users], ['Land', Map],
  ['Crops', Wheat], ['Finance', Wallet], ['Market Prices', TrendingUp],
  ['Weather', CloudSun], ['AI Recommendations', Brain], ['Disease Detection', ScanLine],
  ['Crop Yield Prediction', BarChart3], ['Fertilizer Recommendation', Leaf],
  ['Farming Calendar', CalendarDays], ['Notifications', Bell]
];

function App() {
  const [page,setPage] = useState('Dashboard');
  const [authToken,setAuthToken] = useState(()=>sessionStorage.getItem('samis-auth-token'));
  const [profile,setProfile] = useState(null);
  const [authChecking,setAuthChecking] = useState(()=>Boolean(sessionStorage.getItem('samis-auth-token')));
  const [authError,setAuthError] = useState('');
  const [summary,setSummary] = useState(null);
  const [cropFinancials,setCropFinancials] = useState([]);
  const [dashboardLoading,setDashboardLoading] = useState(true);
  const [farmers,setFarmers] = useState([]);
  const [notifications,setNotifications] = useState([]);
  const [error,setError] = useState('');
  const [editingFarmerId,setEditingFarmerId] = useState(null);
  const [farmerForm,setFarmerForm] = useState(null);
  const [savingFarmer,setSavingFarmer] = useState(false);

  async function loadNotifications() {
    try {
      setNotifications(await api('/notifications/'));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function load() {
    setDashboardLoading(true);
    try {
      setError('');
      const [s,f,cropSummary,n] = await Promise.all([
        api('/dashboard/'),
        api('/farmers/'),
        api('/finance/crop-summary/'),
        api('/notifications/'),
      ]);
      setSummary(s);
      setFarmers(f);
      setCropFinancials(cropSummary);
      setNotifications(n);
    }
    catch(e) { setError(e.message); }
    finally { setDashboardLoading(false); }
  }

  useEffect(() => {
    if (!authToken) {
      setProfile(null);
      setAuthChecking(false);
      return undefined;
    }

    let active = true;
    setAuthChecking(true);
    api('/auth/me/')
      .then(data => {
        if (active) {
          setProfile(data);
          setAuthError('');
        }
      })
      .catch(requestError => {
        if (!active) return;
        if (requestError.status === 401 || requestError.status === 403) {
          clearAuthToken();
          setAuthToken(null);
          setProfile(null);
          setAuthError('Your session expired. Please sign in again.');
        } else {
          setAuthError(`Could not verify your session: ${requestError.message}`);
        }
      })
      .finally(() => { if (active) setAuthChecking(false); });
    return () => { active = false; };
  }, [authToken]);

  useEffect(() => {
    if (authToken) load();
  }, [authToken]);

  function handleAuthenticated(session) {
    setProfile({
      ...session.farmer,
      full_name: session.farmer?.full_name || 'Administrator',
      is_staff: session.is_staff,
    });
    setAuthToken(session.token);
    setAuthError('');
    setError('');
  }

  function startEditingFarmer(farmer) {
    setEditingFarmerId(farmer.id);
    setFarmerForm({
      full_name: farmer.full_name,
      email: farmer.email || '',
      phone: farmer.phone || '',
      village: farmer.village,
      district: farmer.district,
      state: farmer.state,
    });
  }

  function cancelEditingFarmer() {
    setEditingFarmerId(null);
    setFarmerForm(null);
  }

  async function saveFarmer(event) {
    event.preventDefault();
    setSavingFarmer(true);
    try {
      const updatedFarmer = await api(`/farmers/${editingFarmerId}/`, {
        method: 'PATCH',
        body: JSON.stringify(farmerForm),
      });
      setFarmers(current => current.map(farmer => (
        farmer.id === updatedFarmer.id ? updatedFarmer : farmer
      )));
      setProfile(current => current?.id === updatedFarmer.id
        ? { ...current, ...updatedFarmer }
        : current);
      cancelEditingFarmer();
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingFarmer(false);
    }
  }

  async function logout() {
    try {
      await api('/auth/logout/', { method: 'POST' });
      clearAuthToken();
      setAuthToken(null);
      setProfile(null);
      setSummary(null);
      setCropFinancials([]);
      setFarmers([]);
      setNotifications([]);
      cancelEditingFarmer();
      setPage('Dashboard');
      setError('');
      setAuthError('');
    } catch (logoutError) {
      setError(logoutError.message);
    }
  }

  async function markNotificationRead(notification) {
    try {
      const updated = await api(`/notifications/${notification.id}/mark-read/`, { method: 'POST' });
      setNotifications(current => current.map(item => item.id === updated.id ? updated : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const Card=({label,value,unit,icon:Icon})=><Localized><div className="stat"><div className="stat-icon"><Icon size={20}/></div><span>{label}</span><strong>{value ?? '—'}</strong>{unit && <small>{unit}</small>}</div></Localized>;
  const cropProfitData = cropFinancials
    .filter(record => Number(record.income) !== 0 || Number(record.expenses) !== 0)
    .map(record => ({
      ...record,
      label: `${record.crop_name} · ${record.land_name}`,
      income: Number(record.income),
      expenses: Number(record.expenses),
      profit: Number(record.profit_loss),
    }));

  if (authChecking && !profile) {
    return <Localized><main className="auth-shell"><LanguageSelect/><p className="muted">Checking your sign-in…</p></main></Localized>;
  }
  if (!authToken || !profile) {
    return <AuthPage onAuthenticated={handleAuthenticated} initialError={authError}/>;
  }

  return <Localized><div className="shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Sprout/></div><div><b>SAMIS</b><small>Smart Agriculture</small></div></div>
      <p className="nav-label">WORKSPACE</p>{nav
        .filter(([name]) => profile.is_staff || name !== 'Weather')
        .map(([name,Icon])=><button key={name} className={`nav-item ${page===name?'active':''}`} onClick={()=>{setPage(name);if(name==='Dashboard')load();else if(name==='Notifications')loadNotifications()}}><Icon size={18}/>{name}{name==='Notifications' && notifications.some(notification => !notification.is_read) && <span className="nav-notification-dot"/>}</button>)}
      <div className="side-note">Signed in as{profile.is_staff ? ' administrator' : ''}<br/><b>{profile.full_name}</b></div>
    </aside>
    <main className="main"><header><div><span className="eyebrow">AGRICULTURE INTELLIGENCE PLATFORM</span><h1>{page}</h1></div><div className="header-actions"><LanguageSelect/><button className="secondary" onClick={logout}>Sign out</button></div></header>
      {error && <div className="alert">{error}<button onClick={()=>setError('')}>×</button></div>}
      {page==='Dashboard' && <><section className="welcome"><div><span className="pill">● SYSTEM OVERVIEW</span><h2>Welcome to your farm command centre.</h2><p>Manage farmer records, monitor crop activity and explore data-driven tools.</p></div><Sprout size={84}/></section>
        <NotificationsPanel notifications={notifications} onMarkRead={markNotificationRead} limit={5} onViewAll={()=>setPage('Notifications')}/>
        <section className="stats financial-stats">
          <Card label="Total income" value={summary ? formatCurrency(summary.total_income) : '—'} icon={TrendingUp}/>
          <Card label="Total expenses" value={summary ? formatCurrency(summary.total_expenses) : '—'} icon={TrendingDown}/>
          <Card label="Net profit" value={summary ? formatCurrency(summary.net_balance) : '—'} icon={Wallet}/>
        </section>
        <section className="stats record-stats">
          <Card label="Registered farmers" value={summary?.farmers} icon={Users}/>
          <Card label="Land records" value={summary?.lands} icon={Map}/>
          <Card label="Crop records" value={summary?.crop_records} icon={Wheat}/>
          <Card label="Total land area" value={summary ? Number(summary.total_land_area_acres || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—'} unit="acres" icon={Map}/>
        </section>
        <section className="panel dashboard-chart">
          <div className="panel-head"><div><h3>Crop-wise financial performance</h3><p>Income, expenses and net profit based on entries explicitly linked to each crop.</p></div></div>
          <Suspense fallback={<Localized><p className="muted">Loading chart…</p></Localized>}>
            <DashboardCropProfitChart data={cropProfitData} loading={dashboardLoading}/>
          </Suspense>
        </section>
        <Suspense fallback={<Localized><p className="muted">Loading analytics…</p></Localized>}>
          <DashboardAnalyticsCharts
            landAreaByPlot={summary?.land_area_by_plot || []}
            cropStatus={summary?.crop_status || []}
            recentWeather={summary?.recent_weather || []}
            loading={dashboardLoading}
          />
        </Suspense>
        <section className="panel"><div className="panel-head"><div><h3>Getting started</h3><p>Use the workspace menu to add your first farm records.</p></div><button className="secondary" onClick={load}>Refresh data</button></div><div className="steps"><span>01 <b>Register a farmer</b></span><span>02 <b>Add land details</b></span><span>03 <b>Track crop activity</b></span><span>04 <b>Review finances</b></span></div></section></>}
      {page==='Farmers' && (profile.is_staff
        ? <>
          {editingFarmerId !== null && farmerForm && <section className="panel">
            <h3>Update farmer details</h3>
            <form className="module-form" onSubmit={saveFarmer}>
              <label>Full name<input required maxLength="150" value={farmerForm.full_name} onChange={event => setFarmerForm(current => ({ ...current, full_name: event.target.value }))} /></label>
              <label>Email<input type="email" maxLength="254" value={farmerForm.email} onChange={event => setFarmerForm(current => ({ ...current, email: event.target.value }))} /></label>
              <label>Phone<input maxLength="20" value={farmerForm.phone} onChange={event => setFarmerForm(current => ({ ...current, phone: event.target.value }))} /></label>
              <label>Village<input required maxLength="120" value={farmerForm.village} onChange={event => setFarmerForm(current => ({ ...current, village: event.target.value }))} /></label>
              <label>District<input required maxLength="120" value={farmerForm.district} onChange={event => setFarmerForm(current => ({ ...current, district: event.target.value }))} /></label>
              <label>State<input required maxLength="120" value={farmerForm.state} onChange={event => setFarmerForm(current => ({ ...current, state: event.target.value }))} /></label>
              <div className="record-actions">
                <button disabled={savingFarmer}>{savingFarmer ? 'Saving…' : 'Save changes'}</button>
                <button className="secondary" type="button" onClick={cancelEditingFarmer}>Cancel</button>
              </div>
            </form>
          </section>}
          <section className="panel">
            <h3>Registered farmers ({farmers.length})</h3>
            {farmers.length === 0 ? <p className="muted">No farmer profiles yet.</p> : <div className="list">{farmers.map(farmer => (
              <div className="list-row" key={farmer.id}>
                <div><b>{farmer.full_name}</b><small>{farmer.village}, {farmer.district}</small></div>
                <span>{farmer.email || farmer.phone || '—'}</span>
                <button className="secondary" type="button" onClick={() => startEditingFarmer(farmer)}>Edit</button>
              </div>
            ))}</div>}
          </section>
        </>
        : <section className="panel"><h3>My farmer profile</h3><div className="list"><div className="list-row"><b>Name</b><span>{profile.full_name}</span></div><div className="list-row"><b>Email</b><span>{profile.email}</span></div><div className="list-row"><b>Phone</b><span>{profile.phone || '—'}</span></div><div className="list-row"><b>Village / district</b><span>{profile.village}, {profile.district}</span></div></div></section>)}
      {page==='AI Recommendations' && <AIRecommendationsModule farmers={farmers} onError={setError}/>}
      {page==='Disease Detection' && <DiseaseDetectionModule farmers={farmers} onError={setError}/>}
      {page==='Crop Yield Prediction' && <CropYieldModule onError={setError}/>}
      {page==='Fertilizer Recommendation' && <FertilizerRecommendationModule onError={setError}/>}
      {page==='Farming Calendar' && <FarmingCalendarModule onError={setError}/>}
      {page==='Notifications' && <NotificationsPanel notifications={notifications} onMarkRead={markNotificationRead}/>}
      {page==='Land' && <LandModule farmers={farmers} onError={setError}/>}
      {page==='Crops' && <CropsModule farmers={farmers} onError={setError}/>}
      {page==='Finance' && <FinanceModule farmers={farmers} onError={setError}/>}
      {page==='Weather' && profile.is_staff && <WeatherModule onError={setError}/>}
      {page==='Market Prices' && <MarketPricesModule onError={setError} readOnly={!profile.is_staff}/>}
    </main>
  </div></Localized>
}
export default App;
