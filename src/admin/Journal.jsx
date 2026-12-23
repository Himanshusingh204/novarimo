import { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote, Field, FormError, Loading } from '../components/ui';
import { api, formatDate, useApi, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { Head, List, uploadImage } from './shared';

export default function Posts() {
  useTitle('Journal');
  return (
    <>
      <Head title="Journal"><Link className="btn small" to="/admin/journal/new"><Plus size={16} /> Write a story</Link></Head>
      <List
        path="/admin/posts" searchLabel="Search by title" empty="No stories found" columns={['', 'Title', 'Date', 'Visibility']}
        row={(p) => (
          <tr key={p.id}>
            <td>{p.image && <img src={p.image} alt="" />}</td>
            <td><Link to={`/admin/journal/${p.id}`}>{p.title}</Link></td>
            <td>{formatDate(p.created_at)}</td>
            <td>{p.published ? 'Published' : 'Draft'}</td>
          </tr>
        )}
      />
    </>
  );
}

export function PostEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { data, error, reload } = useApi(isNew ? null : `/admin/posts/${id}`);
  useTitle(isNew ? 'New story' : (data?.title ?? 'Story'));
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!isNew && !data) return <Loading />;
  return <Editor key={id} post={data ?? { title: '', excerpt: '', body: '', image: '', published: 1 }} isNew={isNew} />;
}

function Editor({ post, isNew }) {
  const { notify } = useStore();
  const navigate = useNavigate();
  const [image, setImage] = useState(post.image);
  const { onSubmit, busy, error } = useSubmit(async ({ file, ...f }, form) => {
    const photo = file.size ? await uploadImage(file) : image;
    const saved = await api(`/admin/posts${isNew ? '' : `/${post.id}`}`, { method: isNew ? 'POST' : 'PUT', body: { ...f, image: photo, published: f.published === 'on' } });
    notify('Story saved');
    setImage(photo);
    form.elements.file.value = '';
    if (isNew) navigate(`/admin/journal/${saved.id}`, { replace: true });
  });
  return (
    <form onSubmit={onSubmit}>
      <Link className="link back" to="/admin/journal"><ArrowLeft size={16} /> Journal</Link>
      <Head title={isNew ? 'New story' : post.title}><button className="btn small" disabled={busy}>{busy ? 'Saving' : 'Save story'}</button></Head>
      <FormError>{error}</FormError>
      <div className="admin-cols wide-left">
        <section className="panel stack">
          <Field label="Title" name="title" defaultValue={post.title} maxLength={120} required />
          <Field label="Summary" name="excerpt" as="textarea" rows={2} defaultValue={post.excerpt} maxLength={300} required />
          <Field label="Story" name="body" as="textarea" rows={18} defaultValue={post.body} maxLength={20000} hint='Start a line with "## " to make a heading.' required />
        </section>
        <section className="panel stack">
          {image && <img src={image} alt="Current cover" />}
          <Field label="Cover photo" name="file" type="file" accept="image/jpeg,image/png,image/webp" />
          <label className="check"><input type="checkbox" name="published" defaultChecked={Boolean(post.published)} />Published</label>
        </section>
      </div>
    </form>
  );
}
