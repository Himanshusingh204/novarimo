import { useState } from 'react';
import { Empty, ErrorNote, Pager } from '../components/ui';
import { api, useApi } from '../lib';
import { useStore } from '../store';

export function Head({ title, children }) {
  return <header className="admin-head"><h1>{title}</h1><div className="row">{children}</div></header>;
}

// Search box + table + pager over any paged admin endpoint.
export function List({ path, query = '', columns, row, empty, searchLabel }) {
  const [q, setQ] = useState('');
  const [paging, setPaging] = useState({ query, page: 1 });
  const page = paging.query === query ? paging.page : 1;
  const { data, stale, error, reload } = useApi(`${path}?q=${encodeURIComponent(q)}&page=${page}${query}`);
  const list = data ?? stale;
  return (
    <>
      {searchLabel && (
        <input className="admin-search" type="search" placeholder={searchLabel} aria-label={searchLabel} value={q} onChange={(e) => { setQ(e.target.value); setPaging({ query, page: 1 }); }} />
      )}
      {error ? <ErrorNote error={error} retry={reload} /> : !list ? <div className="skeleton" style={{ height: 320 }} /> : !list.items.length ? <Empty title={empty} /> : (
        <div className="table-wrap">
          <table>
            <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{list.items.map((item) => row(item, reload))}</tbody>
          </table>
        </div>
      )}
      {list && <Pager page={page} pages={list.pages} onPage={(n) => setPaging({ query, page: n })} />}
    </>
  );
}

export function useAction() {
  const { notify } = useStore();
  return async (path, options, message, done) => {
    try {
      await api(path, options);
      if (message) notify(message);
      done?.();
    } catch (err) {
      notify(err.message);
    }
  };
}

export async function uploadImage(file) {
  return (await api('/admin/uploads', { method: 'POST', body: file })).url;
}

export const toCents = (value) => Math.round(Number(value) * 100);
