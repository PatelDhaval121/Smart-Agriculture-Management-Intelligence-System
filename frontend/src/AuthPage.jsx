import { useState } from 'react';
import { Sprout } from 'lucide-react';
import { api, saveAuthToken } from './api';
import { LanguageSelect, Localized } from './i18n';

const initialForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  village: '',
  district: 'Navsari',
};

export default function AuthPage({ onAuthenticated, initialError }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isRegister = mode === 'register';

  function set(key, value) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = isRegister
      ? form
      : { email: form.email, password: form.password };
    try {
      const result = await api(`/auth/${mode}/`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      saveAuthToken(result.token);
      onAuthenticated({ farmer: result.farmer, is_staff: result.is_staff, token: result.token });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <Localized><main className="auth-shell">
      <section className="panel auth-panel">
        <div className="auth-language"><LanguageSelect/></div>
        <div className="auth-brand"><span className="brand-icon"><Sprout/></span><div><b>SAMIS</b><small>Smart Agriculture</small></div></div>
        <h1>{isRegister ? 'Create farmer account' : 'Sign in'}</h1>
        <p className="muted">{isRegister ? 'Register to manage your farm records.' : 'Farmers and administrators can sign in to their dashboard.'}</p>
        {initialError && <p className="auth-error" role="alert">{initialError}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <form className="module-form auth-form" onSubmit={submit}>
          {isRegister && <>
            <label>Full name<input required maxLength="150" autoComplete="name" value={form.full_name} onChange={event => set('full_name', event.target.value)}/></label>
            <label>Phone (optional)<input type="tel" maxLength="20" autoComplete="tel" value={form.phone} onChange={event => set('phone', event.target.value)}/></label>
            <label>Village<input required maxLength="120" value={form.village} onChange={event => set('village', event.target.value)}/></label>
            <label>District<input required maxLength="120" value={form.district} onChange={event => set('district', event.target.value)}/></label>
          </>}
          <label>{isRegister ? 'Email' : 'Email or admin username'}<input required type={isRegister ? 'email' : 'text'} maxLength="150" autoComplete={isRegister ? 'email' : 'username'} value={form.email} onChange={event => set('email', event.target.value)}/></label>
          <label>Password<input required type="password" minLength={isRegister ? 5 : undefined} autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={event => set('password', event.target.value)}/></label>
          <button disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to SAMIS?'}
          <button type="button" className="text-button" onClick={() => changeMode(isRegister ? 'login' : 'register')}>
            {isRegister ? 'Sign in' : 'Register'}
          </button>
        </p>
      </section>
    </main></Localized>
  );
}
