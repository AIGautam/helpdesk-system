import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Notifications({ onOpen }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/notifications').then((d) => setItems(d.data)).catch((e) => setError(e.message));
  }, []);

  async function open(n) {
    try {
      if (!n.is_read) await api(`/notifications/${n.id}/read`, { method: 'PATCH' });
      onOpen(n.ticket_id);
    } catch (e) { setError(e.message); }
  }

  return (
    <>
      <h1>Notifications</h1>
      {error && <p className="error">{error}</p>}
      {items?.length === 0 && <p>No notifications yet.</p>}
      {items?.map((n) => (
        <button key={n.id} className={`card ticket ${n.is_read ? '' : 'unread'}`} onClick={() => open(n)}>
          <span>{n.message}</span>
          <small>{new Date(n.created_at).toLocaleString()}</small>
        </button>
      ))}
    </>
  );
}
