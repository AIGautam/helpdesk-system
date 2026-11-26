import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onLogin }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(new FormData(e.target));
      onLogin(await api(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="narrow">
      <h1>{register ? 'Create account' : 'Log in'}</h1>
      <form onSubmit={submit} className="card">
        {register && <input name="name" placeholder="Name" required minLength={2} />}
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required minLength={register ? 8 : 1} maxLength={72} />
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{register ? 'Register' : 'Log in'}</button>
      </form>
      <button className="link" onClick={() => { setRegister(!register); setError(''); }}>
        {register ? 'Already have an account? Log in' : 'New here? Register'}
      </button>
    </main>
  );
}
