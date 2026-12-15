const BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';
export async function api(path, options={}) { const response = await fetch(`${BASE}${path}`, {headers:{'Content-Type':'application/json', ...(options.headers||{})}, ...options}); if(!response.ok) throw new Error(`API error ${response.status}: ${await response.text()}`); return response.json(); }
