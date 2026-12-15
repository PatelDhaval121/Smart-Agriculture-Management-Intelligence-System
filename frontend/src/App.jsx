import React, { useEffect, useState } from 'react';
import { Sprout, LayoutDashboard, Users, Map, Wheat, Wallet, CloudSun, Brain } from 'lucide-react';
import { api } from './api';
import { CropsModule, FinanceModule, LandModule, WeatherModule } from './ModulePages';

const nav = [
  ['Dashboard', LayoutDashboard], ['Farmers', Users], ['Land', Map],
  ['Crops', Wheat], ['Finance', Wallet], ['Weather', CloudSun], ['AI Recommendations', Brain]
];

function App() {
  const [page,setPage] = useState('Dashboard');
  const [summary,setSummary] = useState(null);
  const [farmers,setFarmers] = useState([]);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [form,setForm] = useState({full_name:'',phone:'',village:'',district:'Navsari',state:'Gujarat'});
  const [recommendation,setRecommendation] = useState(null);
  const [inputs,setInputs] = useState({nitrogen:90,phosphorus:42,potassium:43,temperature:25,humidity:80,ph:6.5,rainfall:200});

  async function load() {
    try { setError(''); const [s,f] = await Promise.all([api('/dashboard/'),api('/farmers/')]); setSummary(s); setFarmers(f); }
    catch(e) { setError(e.message); }
  }
  useEffect(()=>{load()},[]);
  async function addFarmer(e) {
    e.preventDefault(); setBusy(true);
    try { await api('/farmers/',{method:'POST',body:JSON.stringify(form)}); setForm({full_name:'',phone:'',village:'',district:'Navsari',state:'Gujarat'}); await load(); }
    catch(e){setError(e.message)} finally{setBusy(false)}
  }
  async function recommend(e) {
    e.preventDefault(); setBusy(true);
    try { setRecommendation(await api('/recommend-crop/',{method:'POST',body:JSON.stringify(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,Number(v)])))})); }
    catch(e){setError(e.message)} finally{setBusy(false)}
  }
  const Card=({label,value,icon:Icon})=><div className="stat"><div className="stat-icon"><Icon size={20}/></div><span>{label}</span><strong>{value ?? '—'}</strong></div>;
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Sprout/></div><div><b>SAMIS</b><small>Smart Agriculture</small></div></div>
      <p className="nav-label">WORKSPACE</p>{nav.map(([name,Icon])=><button key={name} className={`nav-item ${page===name?'active':''}`} onClick={()=>setPage(name)}><Icon size={18}/>{name}</button>)}
      <div className="side-note">Growing smarter, together.</div>
    </aside>
    <main className="main"><header><div><span className="eyebrow">AGRICULTURE INTELLIGENCE PLATFORM</span><h1>{page}</h1></div><div className="profile">Demo Workspace</div></header>
      {error && <div className="alert">{error}<button onClick={()=>setError('')}>×</button></div>}
      {page==='Dashboard' && <><section className="welcome"><div><span className="pill">● SYSTEM OVERVIEW</span><h2>Welcome to your farm command centre.</h2><p>Manage farmer records, monitor crop activity and explore data-driven tools.</p></div><Sprout size={84}/></section>
        <section className="stats"><Card label="Registered farmers" value={summary?.farmers} icon={Users}/><Card label="Land records" value={summary?.lands} icon={Map}/><Card label="Crop records" value={summary?.crop_records} icon={Wheat}/><Card label="Net balance (₹)" value={summary?.net_balance} icon={Wallet}/></section>
        <section className="panel"><div className="panel-head"><div><h3>Getting started</h3><p>Use the workspace menu to add your first farm records.</p></div><button className="secondary" onClick={load}>Refresh data</button></div><div className="steps"><span>01 <b>Register a farmer</b></span><span>02 <b>Add land details</b></span><span>03 <b>Track crop activity</b></span><span>04 <b>Review finances</b></span></div></section></>}
      {page==='Farmers' && <section className="grid-two"><div className="panel"><h3>Add farmer</h3><form onSubmit={addFarmer} className="form">{[['full_name','Full name'],['phone','Phone'],['village','Village'],['district','District']].map(([k,l])=><label key={k}>{l}<input required={['full_name','village'].includes(k)} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<button disabled={busy}>Save farmer</button></form></div><div className="panel"><h3>Registered farmers ({farmers.length})</h3>{farmers.length===0?<p className="muted">No farmer records yet.</p>:<div className="list">{farmers.map(f=><div className="list-row" key={f.id}><div><b>{f.full_name}</b><small>{f.village}, {f.district}</small></div><span>{f.phone}</span></div>)}</div>}</div></section>}
      {page==='AI Recommendations' && <section className="panel"><h3>Crop suitability demo</h3><p className="muted">Enter soil and climate measurements to test the baseline recommendation engine.</p><form onSubmit={recommend} className="input-grid">{Object.entries(inputs).map(([k,v])=><label key={k}>{k.replace('_',' ').toUpperCase()}<input type="number" step="any" value={v} onChange={e=>setInputs({...inputs,[k]:e.target.value})}/></label>)}<button disabled={busy}>Get recommendation</button></form>{recommendation&&<div className="result"><span>DEMO RECOMMENDATION</span><h2>{recommendation.recommended_crop}</h2><p>{recommendation.explanation}</p><small>{recommendation.warning}</small></div>}</section>}
      {page==='Land' && <LandModule farmers={farmers} onError={setError}/>}
      {page==='Crops' && <CropsModule farmers={farmers} onError={setError}/>}
      {page==='Finance' && <FinanceModule farmers={farmers} onError={setError}/>}
      {page==='Weather' && <WeatherModule onError={setError}/>}
      <footer>SAMIS · MCA Major Project Foundation · Validate all agricultural guidance before use.</footer>
    </main>
  </div>
}
export default App;
