import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useToast } from '@/components/common/ToastViewport';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ApiError,
  adminCreateCollection,
  adminDeleteCollection,
  adminListCollections,
  adminUpdateCollection,
  safeUrl,
} from '@/lib/api';
import { STATIC_IMAGE_ASSETS } from '@/lib/metadata';
import { cn } from '@/lib/utils';
import type { CollectionAdminCreate, CollectionResponse } from '@/types/api';

export interface AdminCollectionsTabProps {
  onSessionExpired: () => void;
}

const NONE_SENTINEL = '__none__';
const CUSTOM_ASSET_SENTINEL = '__custom__';

interface CollectionFormState {
  name: string;
  description: string;
  image_url: string;
}

const EMPTY_FORM: CollectionFormState = {
  name: '',
  description: '',
  image_url: '/static/images/hero_banner.png',
};

export function AdminCollectionsTab({
  onSessionExpired,
}: AdminCollectionsTabProps) {
  const toast = useToast();
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCollection, setEditingCollection] =
    useState<CollectionResponse | null>(null);
  const [formState, setFormState] = useState<CollectionFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CollectionResponse | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCollections = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminListCollections();
      setCollections(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to fetch collections.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const openCreate = () => {
    setEditingCollection(null);
    setFormState(EMPTY_FORM);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEdit = (collection: CollectionResponse) => {
    setEditingCollection(collection);
    setFormState({
      name: collection.name,
      description: collection.description,
      image_url: collection.image_url ?? '',
    });
    setFormErrors({});
    setIsFormOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const name = formState.name.trim();
    const description = formState.description.trim();
    const imageUrl = formState.image_url.trim();

    if (name.length < 2 || name.length > 100) {
      nextErrors.name = 'Collection name must be 2–100 characters.';
    }
    if (description.length < 2) {
      nextErrors.description = 'Description must be at least 2 characters.';
    }
    if (imageUrl && !safeUrl(imageUrl)) {
      nextErrors.image_url =
        'Provide a valid /static/... path or HTTPS image URL.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setIsSaving(true);
    const payload: CollectionAdminCreate = {
      name,
      description,
      image_url: imageUrl.length >= 2 ? imageUrl : null,
    };

    try {
      if (editingCollection) {
        const updated = await adminUpdateCollection(
          editingCollection.id,
          payload
        );
        setCollections((prev) =>
          prev.map((item) =>
            item.id === editingCollection.id ? updated : item
          )
        );
        toast.success(`Updated collection "${updated.name}".`);
      } else {
        const created = await adminCreateCollection(payload);
        setCollections((prev) => [...prev, created]);
        toast.success(`Created collection "${created.name}".`);
      }
      setIsFormOpen(false);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setIsFormOpen(false);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to save collection.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeleteCollection(deleteTarget.id);
      setCollections((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id)
      );
      toast.success(`Deleted collection "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete collection.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const matchedAsset = STATIC_IMAGE_ASSETS.find(
    (asset) => asset.url === formState.image_url
  );
  const assetSelectValue = matchedAsset
    ? matchedAsset.url
    : formState.image_url.trim() === ''
      ? NONE_SENTINEL
      : CUSTOM_ASSET_SENTINEL;
  const previewUrl = safeUrl(formState.image_url);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Curated Chapters</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Collections Manager
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Group Scentice perfumes into editorial series for storefront and
            catalog filtering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadCollections()}
            disabled={isLoading}
            className="border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openCreate}
            className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Collection</span>
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
        >
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <div className="border border-ivory-border bg-ivory-elevated p-10 text-center">
          <p className="font-serif text-xl text-ivory-ink">
            No Collections Defined
          </p>
          <p className="mt-1 text-xs text-ivory-muted">
            Create a fragrance series such as The Noir Series or The Floral
            Oasis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => {
            const img = safeUrl(collection.image_url);
            return (
              <article
                key={collection.id}
                className="flex flex-col border border-ivory-border bg-ivory-elevated"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-ivory-border bg-ivory-surface">
                  {img ? (
                    <img
                      src={img}
                      alt={collection.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.18em] text-ivory-muted">
                      No Cover Image
                    </div>
                  )}
                  <span className="absolute left-3 top-3 border border-ivory-border bg-ivory-bg/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-ivory-ink">
                    ID #{collection.id}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-serif text-2xl font-normal text-ivory-ink">
                    {collection.name}
                  </h3>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-ivory-muted">
                    {collection.description}
                  </p>

                  <div className="mt-5 flex items-center justify-end gap-2 border-t border-ivory-border pt-3.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(collection)}
                      className="h-8 border-ivory-border bg-ivory-bg px-3 text-[11px] text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(collection)}
                      className="h-8 border-ivory-border bg-ivory-bg px-3 text-[11px] text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) setIsFormOpen(false);
        }}
      >
        <DialogContent className="surface-ivory max-w-lg border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>
              {editingCollection
                ? `Edit ${editingCollection.name}`
                : 'New Collection'}
            </DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Configure the collection title, narrative description, and cover
              image.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="collection-name"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
              >
                Collection Name <span className="text-[#B91C1C]">*</span>
              </label>
              <Input
                id="collection-name"
                value={formState.name}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g. The Noir Series"
                className="border-ivory-border bg-ivory-bg text-ivory-ink"
              />
              {formErrors.name ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.name}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="collection-description"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
              >
                Description <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                id="collection-description"
                rows={3}
                value={formState.description}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Deep, mysterious compositions crafted with rare woods and spices."
                className="w-full rounded-lg border border-ivory-border bg-ivory-bg px-3.5 py-2.5 text-sm text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
              />
              {formErrors.description ? (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.description}
                </p>
              ) : null}
            </div>

            <div className="space-y-2 rounded-xl border border-ivory-border bg-ivory-surface/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="collection-image-url"
                  className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Cover Image (Optional)
                </label>
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt=""
                    className="h-9 w-14 border border-ivory-border object-cover bg-ivory-elevated"
                  />
                ) : null}
              </div>

              <Select
                value={assetSelectValue}
                onValueChange={(picked) => {
                  if (picked === NONE_SENTINEL) {
                    setFormState((prev) => ({ ...prev, image_url: '' }));
                  } else if (picked !== CUSTOM_ASSET_SENTINEL) {
                    setFormState((prev) => ({ ...prev, image_url: picked }));
                  }
                }}
              >
                <SelectTrigger
                  aria-label="Select collection cover asset"
                  className="h-9 border-ivory-border bg-ivory-elevated text-xs text-ivory-ink"
                >
                  <SelectValue placeholder="Choose static image asset..." />
                </SelectTrigger>
                <SelectContent className="surface-ivory max-h-64 border-ivory-border bg-ivory-elevated text-ivory-ink">
                  <SelectItem value={NONE_SENTINEL}>
                    None (No Cover Image)
                  </SelectItem>
                  <SelectItem value={CUSTOM_ASSET_SENTINEL}>
                    Custom Path / URL Below
                  </SelectItem>
                  {STATIC_IMAGE_ASSETS.map((asset) => (
                    <SelectItem key={asset.url} value={asset.url}>
                      {asset.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                id="collection-image-url"
                value={formState.image_url}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    image_url: e.target.value,
                  }))
                }
                placeholder="/static/images/hero_banner.png"
                className="h-9 border-ivory-border bg-ivory-elevated font-mono text-xs text-ivory-ink"
              />
              {formErrors.image_url ? (
                <p className="text-xs text-[#B91C1C]">
                  {formErrors.image_url}
                </p>
              ) : null}
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                className="border-ivory-border bg-ivory-surface text-ivory-ink"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
              >
                {isSaving
                  ? 'Saving...'
                  : editingCollection
                    ? 'Save Changes'
                    : 'Create Collection'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>Delete Collection</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Deleting this collection unlinks any assigned perfumes (they will
              remain in the catalog without a collection).
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="border border-ivory-border bg-ivory-surface p-3.5 text-xs">
              <p className="font-serif text-base font-medium text-ivory-ink">
                {deleteTarget.name}
              </p>
              <p className="mt-1 text-ivory-muted">{deleteTarget.description}</p>
            </div>
          ) : null}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
              className="border-ivory-border bg-ivory-surface text-ivory-ink"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="bg-[#B91C1C] text-white hover:bg-[#991B1B]"
            >
              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
