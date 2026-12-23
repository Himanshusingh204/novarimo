import { useCallback, useEffect, useState } from 'react';

export async function api(path, { method = 'GET', body, signal } = {}) {
  const raw = body instanceof Blob;
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': raw ? body.type : 'application/json' } : undefined,
      body: body && !raw ? JSON.stringify(body) : body,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error('Could not reach the store. Check your connection and try again.', { cause: err });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}

// Loads path (POSTs when a body string is given) and reloads whenever either changes.
export function useApi(path, body) {
  const key = path && `${path} ${body ?? ''}`;
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const settle = (next) => !controller.signal.aborted && setState({ key: `${path} ${body ?? ''}`, ...next });
    api(path, { signal: controller.signal, ...(body && { method: 'POST', body: JSON.parse(body) }) }).then(
      (data) => settle({ data }),
      (error) => settle({ error }),
    );
    return () => controller.abort();
  }, [path, body, version]);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  const current = state.key === key;
  return { data: current ? state.data : undefined, stale: state.data, error: current ? state.error : undefined, loading: Boolean(path) && !current, reload };
}

// Form helper: hands the fields to action as an object and tracks busy and error state.
export function useSubmit(action) {
  const [state, setState] = useState({ busy: false, error: '' });
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ busy: true, error: '' });
    try {
      await action(Object.fromEntries(new FormData(form)), form);
      setState({ busy: false, error: '' });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };
  return { ...state, onSubmit };
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | AURA` : 'AURA | Watches, jewellery and leather goods';
  }, [title]);
}

export function useSaved(key, fallback) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked; the page still works for this visit.
    }
  }, [key, value]);
  return [value, setValue];
}

const parseDate = (s) => new Date(`${s.replace(' ', 'T')}Z`);
export const formatDate = (s) => parseDate(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (s) => parseDate(s).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const formatMoney = (cents, currency) => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

export const STATUS = {
  pending_payment: 'Awaiting payment',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  return_requested: 'Return requested',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};
