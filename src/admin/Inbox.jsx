import { useState } from 'react';
import { Link } from 'react-router';
import { Rating } from '../components/ui';
import { formatDate, useTitle } from '../lib';
import { Head, List, useAction } from './shared';

export function Reviews() {
  useTitle('Reviews');
  const act = useAction();
  const [status, setStatus] = useState('pending');
  return (
    <>
      <Head title="Reviews" />
      <div className="tabs" role="group" aria-label="Filter by status">
        {[['pending', 'To approve'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([s, label]) => <button key={s} aria-pressed={s === status} onClick={() => setStatus(s)}>{label}</button>)}
      </div>
      <List
        path="/admin/reviews" query={`&status=${status}`} empty="Nothing here" columns={['Product', 'Review', 'By', 'Action']}
        row={(r, reload) => {
          const set = (next) => act(`/admin/reviews/${r.id}`, { method: 'PATCH', body: { status: next } }, `Review ${next}`, reload);
          return (
            <tr key={r.id}>
              <td><Link to={`/product/${r.slug}`}>{r.product}</Link></td>
              <td className="wrap"><Rating value={r.rating} /><strong>{r.title}</strong><p>{r.body}</p></td>
              <td>{r.author}<small className="muted">{formatDate(r.created_at)}</small></td>
              <td><div className="row">
                {r.status !== 'approved' && <button className="btn small" onClick={() => set('approved')}>Approve</button>}
                {r.status !== 'rejected' && <button className="btn ghost small" onClick={() => set('rejected')}>Reject</button>}
              </div></td>
            </tr>
          );
        }}
      />
    </>
  );
}

export function Messages() {
  useTitle('Messages');
  const act = useAction();
  return (
    <>
      <Head title="Messages" />
      <List
        path="/admin/messages" empty="No messages yet" columns={['From', 'Message', 'Received', 'Action']}
        row={(m, reload) => (
          <tr key={m.id} className={m.resolved ? 'dim' : ''}>
            <td>{m.name}<small className="muted">{m.email}</small></td>
            <td className="wrap"><strong>{m.subject}</strong><p>{m.body}</p></td>
            <td>{formatDate(m.created_at)}</td>
            <td><div className="row">
              <a className="btn small" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>Reply</a>
              <button className="btn ghost small" onClick={() => act(`/admin/messages/${m.id}`, { method: 'PATCH', body: { resolved: !m.resolved } }, null, reload)}>{m.resolved ? 'Reopen' : 'Resolve'}</button>
            </div></td>
          </tr>
        )}
      />
    </>
  );
}
