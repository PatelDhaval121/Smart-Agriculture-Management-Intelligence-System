const BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';
const TOKEN_KEY = 'samis-auth-token';

export function saveAuthToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function api(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  const isPublicAuthRequest = path === '/auth/login/' || path === '/auth/register/';
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token && !isPublicAuthRequest && !headers.Authorization) {
    headers.Authorization = `Token ${token}`;
  }

  const response = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!response.ok) {
    const body = await response.text();
    let message = `API error ${response.status}: ${body}`;
    let payload;
    if (response.headers.get('content-type')?.includes('application/json')) {
      try {
        payload = JSON.parse(body);
        if (payload.detail || payload.error) {
          message = payload.detail || payload.error;
        } else {
          message = Object.entries(payload)
            .map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors.join(' ') : errors}`)
            .join('; ') || message;
        }
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
      }
    }
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
