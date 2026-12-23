import { Field, FormError } from '../components/ui';
import { api, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';
import { Head, uploadImage, useAction } from './shared';

function CategoryForm({ category }) {
  const { reloadConfig, notify } = useStore();
  const act = useAction();
  const { onSubmit, busy, error } = useSubmit(async ({ name, file }, form) => {
    const image = file.size ? await uploadImage(file) : (category?.image ?? '');
    await api(`/admin/categories${category ? `/${category.id}` : ''}`, { method: category ? 'PUT' : 'POST', body: { name, image } });
    notify('Category saved');
    form.reset();
    reloadConfig();
  });
  return (
    <form className="panel category" onSubmit={onSubmit}>
      {category?.image ? <img src={category.image} alt="" /> : <div className="category-blank" />}
      <div className="stack">
        <Field label={category ? 'Name' : 'New category name'} name="name" defaultValue={category?.name} key={category?.name} maxLength={60} required />
        <Field label="Photo" name="file" type="file" accept="image/jpeg,image/png,image/webp" />
        <FormError>{error}</FormError>
        <div className="row">
          <button className="btn small" disabled={busy}>{category ? 'Save' : 'Add category'}</button>
          {category && category.count === 0 && <button type="button" className="link" onClick={() => act(`/admin/categories/${category.id}`, { method: 'DELETE' }, 'Category deleted', reloadConfig)}>Delete</button>}
          {category && <span className="muted">{category.count} live products</span>}
        </div>
      </div>
    </form>
  );
}

export default function Categories() {
  useTitle('Categories');
  const { config } = useStore();
  return (
    <>
      <Head title="Categories" />
      <div className="admin-cols">{config?.categories.map((c) => <CategoryForm key={c.id} category={c} />)}<CategoryForm key="new" /></div>
    </>
  );
}
