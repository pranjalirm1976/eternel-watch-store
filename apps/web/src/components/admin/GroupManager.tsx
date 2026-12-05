'use client';

import { useState, type FormEvent } from 'react';
import {
  categorySchema,
  collectionSchema,
  type AdminCategory,
  type AdminCollection,
  type AdminProductRow,
} from '@shop/shared';
import { Alert, Button, Checkbox, Field, Select } from '@/components/ui/form';
import { api } from '@/lib/api-client';
import { formValues, useSubmit } from '@/lib/use-submit';
import { AdminPage, card, useLoad } from './use-load';

type Group = AdminCategory | AdminCollection;
type Kind = 'categories' | 'collections';

/** "Shirts" nested under "Men" shows as "Men › Shirts". */
export function categoryPath(c: AdminCategory, all: AdminCategory[]): string {
  const parent = all.find((p) => p.id === c.parentId);
  return parent ? `${categoryPath(parent, all)} › ${c.name}` : c.name;
}

/** Categories and collections are edited the same way, so they share this screen. */
export function GroupManager({ kind }: { kind: Kind }) {
  const isCategory = kind === 'categories';
  const { data, problem, showError, setProblem, reload } = useLoad<Group[]>(`/admin/${kind}`);
  /** null = form closed, 'new' = adding, otherwise the one being edited */
  const [editing, setEditing] = useState<Group | 'new' | null>(null);
  const [picking, setPicking] = useState<AdminCollection | null>(null);
  const categories = isCategory ? ((data ?? []) as AdminCategory[]) : [];

  function remove(group: Group) {
    if (!window.confirm(`Delete "${group.name}"?`)) return;
    setProblem('');
    api(`/admin/${kind}/${group.id}`, { method: 'DELETE' }).then(reload, showError);
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">{isCategory ? 'Categories' : 'Collections'}</h1>
      {problem && <Alert>{problem}</Alert>}
      {data === null && !problem && <p>Loading…</p>}
      {data?.length === 0 && <p className="text-sm opacity-70">Nothing here yet.</p>}

      {data?.map((g) => (
        <article key={g.id} className={`${card} flex flex-wrap items-center gap-3`}>
          <div className="mr-auto">
            <p className="font-medium">
              {isCategory ? categoryPath(g as AdminCategory, categories) : g.name}
              {!g.isActive && <span className="opacity-60"> (hidden)</span>}
            </p>
            <p className="opacity-60">
              {g.slug} · {'productIds' in g ? `${g.productIds.length}` : `${g.productCount}`}{' '}
              products
            </p>
          </div>
          {'productIds' in g && (
            <Button variant="secondary" onClick={() => setPicking(g)}>
              Products
            </Button>
          )}
          <Button variant="secondary" onClick={() => setEditing(g)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => remove(g)}>
            Delete
          </Button>
        </article>
      ))}

      {picking && (
        <ProductPicker
          key={picking.id}
          collection={picking}
          onClose={() => setPicking(null)}
          onSaved={() => {
            setPicking(null);
            void reload();
          }}
        />
      )}

      {editing ? (
        <GroupForm
          key={editing === 'new' ? 'new' : editing.id}
          kind={kind}
          group={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : (
        <Button onClick={() => setEditing('new')}>
          Add {isCategory ? 'category' : 'collection'}
        </Button>
      )}
    </main>
  );
}

function GroupForm({
  kind,
  group,
  categories,
  onSaved,
  onClose,
}: {
  kind: Kind;
  group: Group | null;
  categories: AdminCategory[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const isCategory = kind === 'categories';
  const { submit, pending, error, fieldErrors } = useSubmit(
    isCategory ? categorySchema : collectionSchema,
  );
  const category = isCategory ? (group as AdminCategory | null) : null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    const body = {
      ...values,
      isActive: values.isActive === 'on',
      ...(isCategory
        ? { sortOrder: Number(values.sortOrder), showOnHome: values.showOnHome === 'on' }
        : {}),
    };
    void submit(body, async () => {
      await api(group ? `/admin/${kind}/${group.id}` : `/admin/${kind}`, {
        method: group ? 'PATCH' : 'POST',
        body,
      });
      onSaved();
    });
  }

  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`} noValidate>
      <h2 className="text-lg font-semibold">{group ? `Edit ${group.name}` : 'New'}</h2>
      <Field label="Name" name="name" defaultValue={group?.name} errors={fieldErrors.name} />
      <Field
        label="Link name (leave empty to make one)"
        name="slug"
        defaultValue={group?.slug}
        errors={fieldErrors.slug}
      />
      <Field
        label="Description (optional)"
        name="description"
        defaultValue={group?.description ?? ''}
        errors={fieldErrors.description}
      />
      <Field
        label="Image link (optional)"
        name="imageUrl"
        defaultValue={group?.imageUrl ?? ''}
        errors={fieldErrors.imageUrl}
      />
      {isCategory && (
        <>
          <Select label="Inside" name="parentId" defaultValue={category?.parentId ?? ''}>
            <option value="">(top level)</option>
            {categories
              .filter((c) => c.id !== group?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {categoryPath(c, categories)}
                </option>
              ))}
          </Select>
          <Field
            label="Sort order (smaller shows first)"
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={category?.sortOrder ?? 0}
            errors={fieldErrors.sortOrder}
          />
          <Checkbox
            label="Show on homepage (a hero slide, in sort order; needs at least one product)"
            name="showOnHome"
            defaultChecked={category?.showOnHome ?? false}
          />
        </>
      )}
      <Checkbox
        label="Visible in the store"
        name="isActive"
        defaultChecked={group?.isActive ?? true}
      />
      {error && <Alert>{error.message}</Alert>}
      <div className="flex gap-2">
        <Button disabled={pending}>Save</Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ProductPicker({
  collection,
  onSaved,
  onClose,
}: {
  collection: AdminCollection;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { data, problem, showError } = useLoad<AdminProductRow[]>('/admin/products?limit=100');
  const [chosen, setChosen] = useState(collection.productIds);

  const save = () =>
    api(`/admin/collections/${collection.id}/products`, {
      method: 'PATCH',
      body: { productIds: chosen },
    }).then(onSaved, showError);

  return (
    <div className={`${card} flex flex-col gap-2`}>
      <h2 className="text-lg font-semibold">Products in {collection.name}</h2>
      <p className="opacity-60">Shown in the order you tick them.</p>
      {problem && <Alert>{problem}</Alert>}
      {data?.length === 0 && <p>Add products first.</p>}
      {data?.map((p) => (
        <Checkbox
          key={p.id}
          label={`${p.title}${p.status === 'ACTIVE' ? '' : ` (${p.status.toLowerCase()})`}`}
          checked={chosen.includes(p.id)}
          onChange={(e) =>
            setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter((id) => id !== p.id))
          }
        />
      ))}
      <div className="flex gap-2">
        <Button onClick={() => void save()}>Save products</Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
