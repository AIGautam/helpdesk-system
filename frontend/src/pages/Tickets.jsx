import { useCallback, useEffect, useState } from 'react';
import { api, CATEGORIES, PRIORITIES, STATUSES, label } from '../api.js';
import TicketForm from './TicketForm.jsx';

export default function Tickets({ user, onOpen }) {
  const [query, setQuery] = useState({ page: 1, sortBy: 'created_at', order: 'desc' });
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (isCurrent = () => true) => {
    const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v));
    try {
      const [list, s] = await Promise.all([api(`/tickets?${params}`), api('/tickets/stats')]);
      if (!isCurrent()) return; // ignore responses for old filters
      setResult(list);
      setStats(s.data);
      setError('');
    } catch (err) {
      if (isCurrent()) setError(err.message);
    }
  }, [query]);

  useEffect(() => {
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [load]);

  const set = (key) => (e) => setQuery({ ...query, page: 1, [key]: e.target.value });
  const filter = (key, options, all) => (
    <select aria-label={all} value={query[key] || ''} onChange={set(key)}>
      <option value="">{all}</option>
      {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
    </select>
  );

  return (
    <>
      {stats && (
        <div className="row stats">
          <div className="card"><b>{stats.total}</b>total</div>
          {STATUSES.map((s) => <div className="card" key={s}><b>{stats.byStatus[s] || 0}</b>{label(s)}</div>)}
        </div>
      )}
      {user.role === 'user' && (
        <button onClick={() => setCreating(!creating)}>{creating ? 'Cancel' : 'New ticket'}</button>
      )}
      {creating && (
        <TicketForm submitLabel="Create" onSubmit={async (body) => {
          await api('/tickets', { method: 'POST', body });
          setCreating(false);
          await load();
        }} />
      )}
      <div className="row">
        <input placeholder="Search" aria-label="Search" maxLength={100} onChange={set('search')} />
        {filter('status', STATUSES, 'All statuses')}
        {filter('priority', PRIORITIES, 'All priorities')}
        {filter('category', CATEGORIES, 'All categories')}
        <select aria-label="Sort by" value={query.sortBy} onChange={set('sortBy')}>
          <option value="created_at">Newest / oldest</option>
          <option value="updated_at">Last updated</option>
          <option value="priority">Priority</option>
          <option value="status">Status</option>
        </select>
        <select aria-label="Order" value={query.order} onChange={set('order')}>
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </div>
      {error && <p className="error">{error}</p>}
      {result?.data.length === 0 && <p>No tickets found.</p>}
      {result?.data.map((t) => (
        <button className="card ticket" key={t.id} onClick={() => onOpen(t.id)}>
          <strong>#{t.id} {t.title}</strong>
          <span>
            {label(t.status)} · {t.priority} · {t.category}
            {user.role === 'admin' && ` · ${t.owner_name}`}
          </span>
        </button>
      ))}
      {result?.pagination.totalPages > 1 && (
        <div className="row">
          <button disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
          <span>Page {query.page} of {result.pagination.totalPages}</span>
          <button disabled={query.page >= result.pagination.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
        </div>
      )}
    </>
  );
}
