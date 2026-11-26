import { useCallback, useEffect, useState } from 'react';
import { api, PRIORITIES, STATUSES, label } from '../api.js';
import TicketForm from './TicketForm.jsx';

export default function TicketDetail({ id, user, onBack }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [t, c, a] = await Promise.all(
      ['', '/comments', '/activity'].map((p) => api(`/tickets/${id}${p}`))
    );
    setData({ ticket: t.data, comments: c.data, activity: a.data });
  }, [id]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  // Runs an action, shows any error, then reloads the latest data
  async function run(action) {
    setError('');
    try { await action(); } catch (e) { setError(e.message); }
    await load().catch((e) => setError(e.message));
  }

  if (!data) return <><button onClick={onBack}>Back</button><p>{error || 'Loading…'}</p></>;
  const { ticket, comments, activity } = data;
  const isAdmin = user.role === 'admin';
  const canEdit = !isAdmin && ticket.status === 'open';

  const manage = (key) => (e) => {
    const body = { [key]: e.target.value };
    run(() => api(`/tickets/${id}/manage`, { method: 'PATCH', body }));
  };

  async function remove() {
    if (!window.confirm('Delete this ticket?')) return;
    try {
      await api(`/tickets/${id}`, { method: 'DELETE' });
      onBack();
    } catch (e) { setError(e.message); }
  }

  function comment(e) {
    e.preventDefault();
    const form = e.target;
    run(async () => {
      await api(`/tickets/${id}/comments`, { method: 'POST', body: { body: form.body.value } });
      form.reset();
    });
  }

  return (
    <>
      <button onClick={onBack}>Back</button>
      <h1>#{ticket.id} {ticket.title}</h1>
      <p>{label(ticket.status)} · {ticket.priority} · {ticket.category} · {ticket.owner_name} ({ticket.owner_email})</p>
      {error && <p className="error">{error}</p>}
      {editing && canEdit ? (
        <TicketForm initial={ticket} submitLabel="Save" onSubmit={async (body) => {
          await api(`/tickets/${id}`, { method: 'PATCH', body });
          setEditing(false);
          await load();
        }} />
      ) : (
        <p className="card text">{ticket.description}</p>
      )}
      <div className="row">
        {canEdit && <button onClick={() => setEditing(!editing)}>{editing ? 'Cancel' : 'Edit'}</button>}
        {(isAdmin || canEdit) && <button onClick={remove}>Delete</button>}
        {isAdmin && (
          <>
            <label>Status <select value={ticket.status} onChange={manage('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select></label>
            <label>Priority <select value={ticket.priority} onChange={manage('priority')}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select></label>
          </>
        )}
      </div>
      <h2>Comments</h2>
      {comments.map((c) => (
        <div className="card" key={c.id}>
          <strong>{c.author_name} ({c.author_role})</strong>
          <span className="text">{c.body}</span>
          <small>{new Date(c.created_at).toLocaleString()}</small>
        </div>
      ))}
      {(isAdmin || ticket.status !== 'closed') && (
        <form onSubmit={comment} className="card">
          <textarea name="body" placeholder="Write a comment" required maxLength={2000} />
          <button>Add comment</button>
        </form>
      )}
      <h2>Activity</h2>
      <ul>
        {activity.map((a) => (
          <li key={a.id}>
            {new Date(a.created_at).toLocaleString()}: {a.actor_name} · {a.action}
            {a.details.to && ` (${label(a.details.from)} → ${label(a.details.to)})`}
          </li>
        ))}
      </ul>
    </>
  );
}
