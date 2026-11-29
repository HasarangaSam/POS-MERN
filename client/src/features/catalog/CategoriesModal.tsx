import { useState, type FormEvent } from 'react';
import { Button, Input, Modal } from '@/components/ui';
import { useMutation } from '@/lib/api';
import type { Category } from '@/types/api';
import { createCategory, deleteCategory, renameCategory } from './catalogApi';

type Props = {
  categories: Category[];
  onClose: () => void;
  /** Called after any change so the caller can refetch. */
  onChanged: () => void;
};

export function CategoriesModal({ categories, onClose, onChanged }: Props) {
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const create = useMutation(createCategory);
  const rename = useMutation(renameCategory);
  const remove = useMutation(deleteCategory);
  const error = create.error ?? rename.error ?? remove.error;

  function resetErrors() {
    create.reset();
    rename.reset();
    remove.reset();
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    resetErrors();
    if (!newName.trim()) return;
    if (await create.run({ name: newName.trim() })) {
      setNewName('');
      onChanged();
    }
  }

  async function onRename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing?.name.trim()) return;
    resetErrors();
    if (await rename.run({ id: editing.id, name: editing.name.trim() })) {
      setEditing(null);
      onChanged();
    }
  }

  async function onDelete(category: Category) {
    if (!window.confirm(`Delete the category "${category.name}"?`)) return;
    resetErrors();
    await remove.run(category.id);
    // A 409 means products still use it; the error is shown. Refetch either way.
    onChanged();
  }

  return (
    <Modal title="Categories" onClose={onClose}>
      <form className="flex items-end gap-2" onSubmit={onCreate}>
        <div className="flex-1">
          <Input
            label="New category"
            autoFocus
            maxLength={60}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </div>
        <Button type="submit" loading={create.loading} disabled={!newName.trim()}>
          Add
        </Button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-sm bg-danger-50 px-3 py-2 text-danger-700">
          {error}
        </p>
      )}

      {categories.length === 0 ? (
        <p className="mt-6 text-center text-fg-muted">No categories yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-md border border-border">
          {categories.map((c) =>
            editing?.id === c.id ? (
              <li key={c.id} className="p-2">
                <form className="flex items-end gap-2" onSubmit={onRename}>
                  <div className="flex-1">
                    <Input
                      label={`Rename ${c.name}`}
                      autoFocus
                      maxLength={60}
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    />
                  </div>
                  <Button type="submit" size="md" loading={rename.loading}>
                    Save
                  </Button>
                  <Button variant="ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </form>
              </li>
            ) : (
              <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span>{c.name}</span>
                <span className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Rename ${c.name}`}
                    onClick={() => {
                      resetErrors();
                      setEditing(c);
                    }}
                  >
                    Rename
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${c.name}`}
                    className="text-danger-700"
                    onClick={() => void onDelete(c)}
                  >
                    Delete
                  </Button>
                </span>
              </li>
            ),
          )}
        </ul>
      )}
    </Modal>
  );
}
