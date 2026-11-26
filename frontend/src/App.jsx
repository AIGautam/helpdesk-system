import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Tickets from './pages/Tickets.jsx';
import TicketDetail from './pages/TicketDetail.jsx';
import Notifications from './pages/Notifications.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [view, setView] = useState({ name: 'list' });

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me').then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <main>Loading…</main>;
  if (!user) {
    return <Login onLogin={({ user, token }) => { setToken(token); setUser(user); setView({ name: 'list' }); }} />;
  }
  const open = (id) => setView({ name: 'detail', id });

  return (
    <>
      <header>
        <strong>Helpdesk</strong>
        <button onClick={() => setView({ name: 'list' })}>Tickets</button>
        <button onClick={() => setView({ name: 'notifications' })}>Notifications</button>
        <span className="grow">{user.name} ({user.role})</span>
        <button onClick={() => { setToken(null); setUser(null); }}>Log out</button>
      </header>
      <main>
        {view.name === 'list' && <Tickets user={user} onOpen={open} />}
        {view.name === 'detail' && <TicketDetail id={view.id} user={user} onBack={() => setView({ name: 'list' })} />}
        {view.name === 'notifications' && <Notifications onOpen={open} />}
      </main>
    </>
  );
}
