import { useState } from 'react';
import { CATEGORIES, PRIORITIES } from '../api.js';

export default function TicketForm({ initial = {}, submitLabel, onSubmit }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <input name="title" placeholder="Title" defaultValue={initial.title} required minLength={3} maxLength={150} />
      <textarea name="description" placeholder="Describe the problem" defaultValue={initial.description} required minLength={10} maxLength={5000} />
      <div className="row">
        <select name="category" aria-label="Category" defaultValue={initial.category || 'technical'}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select name="priority" aria-label="Priority" defaultValue={initial.priority || 'medium'}>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <button disabled={busy}>{submitLabel}</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
