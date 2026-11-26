// localStorage keeps the demo simple; see README for the trade-off
export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => (t ? localStorage.setItem('token', t) : localStorage.removeItem('token'));

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() && { Authorization: `Bearer ${getToken()}` }),
    },
    body: body && JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && getToken()) {
      setToken(null);
      window.location.reload();
    }
    const details = data.error?.details?.map((d) => `${d.field}: ${d.message}`).join(', ');
    throw new Error(details || data.error?.message || 'Request failed');
  }
  return data;
}

export const CATEGORIES = ['technical', 'billing', 'account', 'general'];
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
export const label = (v) => v.replace('_', ' ');
