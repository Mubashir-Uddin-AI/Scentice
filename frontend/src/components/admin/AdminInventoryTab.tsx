import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useToast } from '@/components/common/ToastViewport';
import { Badge } from '@/components/ui/badge';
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
import { Slider } from '@/components/ui/slider';
import {
  ApiError,
  adminCreatePerfume,
  adminDeletePerfume,
  adminListCollections,
  adminListPerfumes,
  adminUpdatePerfume,
  safeUrl,
} from '@/lib/api';
import { STATIC_IMAGE_ASSETS } from '@/lib/metadata';
import { cn, formatPKR } from '@/lib/utils';
import type {
  AdminPerfumeResponse,
  CollectionResponse,
  PerfumeAdminCreate,
} from '@/types/api';

export interface AdminInventoryTabProps {
  onSessionExpired: () => void;
}

const SCENT_GROUP_PRESETS = ['Woody', 'Floral', 'Spicy', 'Citrus'] as const;
const INTENSITY_PRESETS = ['Eau de Parfum', 'Extrait de Parfum'] as const;
const NONE_SENTINEL = '__none__';
const CUSTOM_ASSET_SENTINEL = '__custom__';

interface PerfumeFormState {
  name: string;
  scent_group: string;
  intensity: string;
  price_pkr: string;
  description: string;
  stock_quantity: string;
  collection_id: string;
  top_note: string;
  heart_note: string;
  base_note: string;
  longevity_rating: number;
  sillage_rating: number;
  image_url: string;
  image_url_2: string;
  image_url_3: string;
}

const INITIAL_FORM_STATE: PerfumeFormState = {
  name: '',
  scent_group: 'Woody',
  intensity: 'Eau de Parfum',
  price_pkr: '3500',
  description: '',
  stock_quantity: '50',
  collection_id: NONE_SENTINEL,
  top_note: '',
  heart_note: '',
  base_note: '',
  longevity_rating: 8,
  sillage_rating: 8,
  image_url: '/static/images/aura_oud.png',
  image_url_2: '',
  image_url_3: '',
};

function toFormState(perfume: AdminPerfumeResponse): PerfumeFormState {
  return {
    name: perfume.name,
    scent_group: perfume.scent_group,
    intensity: perfume.intensity,
    price_pkr: String(perfume.price_pkr),
    description: perfume.description ?? '',
    stock_quantity: String(perfume.stock_quantity),
    collection_id:
      perfume.collection_id != null ? String(perfume.collection_id) : NONE_SENTINEL,
    top_note: perfume.top_note,
    heart_note: perfume.heart_note,
    base_note: perfume.base_note,
    longevity_rating: Math.max(1, Math.min(10, perfume.longevity_rating || 8)),
    sillage_rating: Math.max(1, Math.min(10, perfume.sillage_rating || 8)),
    image_url: perfume.image_url,
    image_url_2: perfume.image_url_2 ?? '',
    image_url_3: perfume.image_url_3 ?? '',
  };
}

function getStockBadge(qty: number) {
  if (qty <= 0) {
    return <Badge variant="destructive">Out of Stock (0)</Badge>;
  }
  if (qty <= 5) {
    return <Badge variant="warning">Low Stock ({qty})</Badge>;
  }
  return <Badge variant="success">In Stock ({qty})</Badge>;
}

interface ImageFieldPickerProps {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder: string;
  error?: string;
}

function ImageFieldPicker({
  id,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  error,
}: ImageFieldPickerProps) {
  const matchedPreset = STATIC_IMAGE_ASSETS.find((asset) => asset.url === value);
  const selectValue = matchedPreset
    ? matchedPreset.url
    : value.trim() === '' && !required
      ? NONE_SENTINEL
      : CUSTOM_ASSET_SENTINEL;

  const previewUrl = safeUrl(value);

  return (
    <div className="space-y-2 rounded-xl border border-ivory-border bg-ivory-surface/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
        >
          {label} {required ? <span className="text-[#B91C1C]">*</span> : null}
        </label>
        {previewUrl ? (
          <img
            src={previewUrl}
            alt=""
            className="h-9 w-9 rounded-lg border border-ivory-border object-cover bg-ivory-elevated"
          />
        ) : null}
      </div>

      <Select
        value={selectValue}
        onValueChange={(picked) => {
          if (picked === NONE_SENTINEL) {
            onChange('');
          } else if (picked !== CUSTOM_ASSET_SENTINEL) {
            onChange(picked);
          }
        }}
      >
        <SelectTrigger
          aria-label={`Select static asset for ${label}`}
          className="h-9 border-ivory-border bg-ivory-elevated text-xs text-ivory-ink"
        >
          <SelectValue placeholder="Choose static image asset..." />
        </SelectTrigger>
        <SelectContent className="surface-ivory max-h-64 border-ivory-border bg-ivory-elevated text-ivory-ink">
          {!required ? (
            <SelectItem value={NONE_SENTINEL}>None (Empty / Omitted)</SelectItem>
          ) : null}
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
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 border-ivory-border bg-ivory-elevated font-mono text-xs text-ivory-ink placeholder:text-ivory-muted/60"
      />
      {error ? <p className="text-xs text-[#B91C1C]">{error}</p> : null}
    </div>
  );
}

export function AdminInventoryTab({
  onSessionExpired,
}: AdminInventoryTabProps) {
  const toast = useToast();
  const [perfumes, setPerfumes] = useState<AdminPerfumeResponse[]>([]);
  const [collections, setCollections] = useState<CollectionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [scentFilter, setScentFilter] = useState('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPerfume, setEditingPerfume] = useState<AdminPerfumeResponse | null>(
    null
  );
  const [formState, setFormState] = useState<PerfumeFormState>(INITIAL_FORM_STATE);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminPerfumeResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [perfumeRows, collectionRows] = await Promise.all([
        adminListPerfumes(),
        adminListCollections(),
      ]);
      setPerfumes(Array.isArray(perfumeRows) ? perfumeRows : []);
      setCollections(Array.isArray(collectionRows) ? collectionRows : []);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load perfume inventory.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const collectionNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const col of collections) {
      map.set(col.id, col.name);
    }
    return map;
  }, [collections]);

  const filteredPerfumes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return perfumes.filter((item) => {
      if (
        scentFilter !== 'ALL' &&
        item.scent_group.toLowerCase() !== scentFilter.toLowerCase()
      ) {
        return false;
      }
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.scent_group.toLowerCase().includes(query) ||
        item.top_note.toLowerCase().includes(query) ||
        item.heart_note.toLowerCase().includes(query) ||
        item.base_note.toLowerCase().includes(query)
      );
    });
  }, [perfumes, searchQuery, scentFilter]);

  const openCreateModal = () => {
    setEditingPerfume(null);
    setFormState(INITIAL_FORM_STATE);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditModal = (perfume: AdminPerfumeResponse) => {
    setEditingPerfume(perfume);
    setFormState(toFormState(perfume));
    setFormErrors({});
    setIsFormOpen(true);
  };

  const validateAndBuildPayload = (): PerfumeAdminCreate | null => {
    const nextErrors: Record<string, string> = {};
    const name = formState.name.trim();
    const description = formState.description.trim();
    const scentGroup = formState.scent_group.trim();
    const intensity = formState.intensity.trim();
    const topNote = formState.top_note.trim();
    const heartNote = formState.heart_note.trim();
    const baseNote = formState.base_note.trim();
    const price = Number(formState.price_pkr);
    const stock = Number(formState.stock_quantity);
    const img1 = formState.image_url.trim();
    const img2Raw = formState.image_url_2.trim();
    const img3Raw = formState.image_url_3.trim();

    if (name.length < 2 || name.length > 100) {
      nextErrors.name = 'Name must be between 2 and 100 characters.';
    }
    if (description.length > 2000) {
      nextErrors.description = 'Description must be 2000 characters or fewer.';
    }
    if (scentGroup.length < 2 || scentGroup.length > 50) {
      nextErrors.scent_group = 'Scent group must be 2–50 characters.';
    }
    if (intensity.length < 2 || intensity.length > 50) {
      nextErrors.intensity = 'Concentration must be 2–50 characters.';
    }
    if (!Number.isFinite(price) || price <= 0) {
      nextErrors.price_pkr = 'Price (PKR) must be greater than 0.';
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 10000) {
      nextErrors.stock_quantity = 'Stock must be a whole number (0–10,000).';
    }
    if (topNote.length < 2 || topNote.length > 100) {
      nextErrors.top_note = 'Top notes must be 2–100 characters.';
    }
    if (heartNote.length < 2 || heartNote.length > 100) {
      nextErrors.heart_note = 'Heart notes must be 2–100 characters.';
    }
    if (baseNote.length < 2 || baseNote.length > 100) {
      nextErrors.base_note = 'Base notes must be 2–100 characters.';
    }
    if (img1.length < 2 || !safeUrl(img1)) {
      nextErrors.image_url =
        'Provide a valid relative path (/static/...) or HTTPS image URL.';
    }
    if (img2Raw && (img2Raw.length < 2 || !safeUrl(img2Raw))) {
      nextErrors.image_url_2 =
        'Optional image 2 must be empty or a valid /static/... or HTTPS URL.';
    }
    if (img3Raw && (img3Raw.length < 2 || !safeUrl(img3Raw))) {
      nextErrors.image_url_3 =
        'Optional image 3 must be empty or a valid /static/... or HTTPS URL.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return null;
    }

    setFormErrors({});
    const parsedCollectionId =
      formState.collection_id && formState.collection_id !== NONE_SENTINEL
        ? Number(formState.collection_id)
        : null;

    return {
      name,
      scent_group: scentGroup,
      intensity,
      price_pkr: price,
      description: description.length > 0 ? description : null,
      top_note: topNote,
      heart_note: heartNote,
      base_note: baseNote,
      image_url: img1,
      image_url_2: img2Raw.length >= 2 ? img2Raw : null,
      image_url_3: img3Raw.length >= 2 ? img3Raw : null,
      longevity_rating: formState.longevity_rating,
      sillage_rating: formState.sillage_rating,
      collection_id: parsedCollectionId,
      stock_quantity: stock,
    };
  };

  const handleSavePerfume = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = validateAndBuildPayload();
    if (!payload) {
      toast.error('Please review the highlighted fields before saving.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingPerfume) {
        const updated = await adminUpdatePerfume(editingPerfume.id, payload);
        setPerfumes((prev) =>
          prev.map((item) => (item.id === editingPerfume.id ? updated : item))
        );
        toast.success(`Updated ${updated.name}.`);
      } else {
        const created = await adminCreatePerfume(payload);
        setPerfumes((prev) => [...prev, created]);
        toast.success(`Created ${created.name}.`);
      }
      setIsFormOpen(false);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setIsFormOpen(false);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to save perfume.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeletePerfume(deleteTarget.id);
      setPerfumes((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete perfume.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Catalog &amp; Stock Control</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Perfumes &amp; Inventory
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Create or edit 50ml fragrances, olfactory notes, performance ratings,
            and bottle stock counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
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
            onClick={openCreateModal}
            className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Perfume</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-ivory-border bg-ivory-elevated p-4 sm:grid-cols-[1fr_200px]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by perfume name or olfactory note..."
            aria-label="Search perfumes"
            className="border-ivory-border bg-ivory-bg pl-9 text-ivory-ink placeholder:text-ivory-muted/70"
          />
        </div>

        <Select value={scentFilter} onValueChange={setScentFilter}>
          <SelectTrigger
            aria-label="Filter by scent family"
            className="border-ivory-border bg-ivory-bg text-ivory-ink"
          >
            <SelectValue placeholder="All Families" />
          </SelectTrigger>
          <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
            <SelectItem value="ALL">All Families ({perfumes.length})</SelectItem>
            {SCENT_GROUP_PRESETS.map((group) => (
              <SelectItem key={group} value={group}>
                {group}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <div className="border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C] rounded-xl" role="alert">
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" aria-label="Loading perfumes">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-2xl border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : filteredPerfumes.length === 0 ? (
        <div className="rounded-2xl border border-ivory-border bg-ivory-elevated p-10 text-center">
          <p className="font-serif text-xl text-ivory-ink">No Perfumes Found</p>
          <p className="mt-1 text-xs text-ivory-muted">
            {perfumes.length === 0
              ? 'Add your first Scentice creation to populate the catalog.'
              : 'No creations match your current search or family filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-ivory-border bg-ivory-elevated lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-ivory-border bg-ivory-surface text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                  <th className="px-4 py-3">Creation</th>
                  <th className="px-4 py-3">Family &amp; Collection</th>
                  <th className="px-4 py-3">Olfactory Pyramid</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {filteredPerfumes.map((perfume) => {
                  const thumb =
                    safeUrl(perfume.image_url, {
                      fallback: '/static/images/aura_oud.png',
                    }) || '/static/images/aura_oud.png';
                  const colName =
                    perfume.collection_id != null
                      ? collectionNameById.get(perfume.collection_id)
                      : null;
                  return (
                    <tr
                      key={perfume.id}
                      className="align-middle hover:bg-ivory-bg/60"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={thumb}
                            alt={perfume.name}
                            className="h-14 w-11 shrink-0 rounded-lg border border-ivory-border object-cover bg-ivory-surface"
                          />
                          <div>
                            <p className="font-serif text-base font-medium text-ivory-ink">
                              {perfume.name}
                            </p>
                            <p className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
                              {perfume.intensity} &middot; L{perfume.longevity_rating}/S
                              {perfume.sillage_rating}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <Badge variant="outline" className="border-ivory-border">
                          {perfume.scent_group}
                        </Badge>
                        <p className="mt-1.5 text-[11px] text-ivory-muted">
                          {colName ?? 'Standalone'}
                        </p>
                      </td>

                      <td className="max-w-[250px] px-4 py-3 text-[11px] leading-relaxed text-ivory-muted">
                        <p className="truncate">
                          <strong className="text-ivory-ink">Top:</strong>{' '}
                          {perfume.top_note}
                        </p>
                        <p className="truncate">
                          <strong className="text-ivory-ink">Heart:</strong>{' '}
                          {perfume.heart_note}
                        </p>
                        <p className="truncate">
                          <strong className="text-ivory-ink">Base:</strong>{' '}
                          {perfume.base_note}
                        </p>
                      </td>

                      <td className="px-4 py-3 font-mono font-semibold text-ivory-ink whitespace-nowrap">
                        {formatPKR(perfume.price_pkr)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {getStockBadge(perfume.stock_quantity)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(perfume)}
                            className="h-8 border-ivory-border bg-ivory-bg px-3 text-[11px] text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Delete ${perfume.name}`}
                            onClick={() => setDeleteTarget(perfume)}
                            className="h-8 w-8 border-ivory-border bg-ivory-bg text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {filteredPerfumes.map((perfume) => {
              const thumb =
                safeUrl(perfume.image_url, {
                  fallback: '/static/images/aura_oud.png',
                }) || '/static/images/aura_oud.png';
              const colName =
                perfume.collection_id != null
                  ? collectionNameById.get(perfume.collection_id)
                  : null;
              return (
                <article
                  key={perfume.id}
                  className="border border-ivory-border bg-ivory-elevated p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={thumb}
                      alt={perfume.name}
                      className="h-16 w-12 shrink-0 border border-ivory-border object-cover bg-ivory-surface"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-serif text-lg font-medium text-ivory-ink">
                          {perfume.name}
                        </h3>
                        <span className="font-mono text-xs font-semibold text-ivory-ink">
                          {formatPKR(perfume.price_pkr)}
                        </span>
                      </div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
                        {perfume.scent_group} &middot; {perfume.intensity}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {getStockBadge(perfume.stock_quantity)}
                        {colName ? (
                          <span className="text-[11px] text-ivory-muted">
                            {colName}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <p className="border-t border-ivory-border pt-2 text-[11px] leading-relaxed text-ivory-muted">
                    {perfume.top_note} &bull; {perfume.heart_note} &bull;{' '}
                    {perfume.base_note}
                  </p>

                  <div className="flex items-center justify-end gap-2 border-t border-ivory-border pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(perfume)}
                      className="h-8 border-ivory-border bg-ivory-bg text-ivory-ink"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(perfume)}
                      className="h-8 border-ivory-border bg-ivory-bg text-[#B91C1C]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Create / Edit Modal */}
      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) setIsFormOpen(false);
        }}
      >
        <DialogContent className="surface-ivory max-h-[90vh] max-w-2xl overflow-y-auto border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>
              {editingPerfume
                ? `Edit ${editingPerfume.name}`
                : 'Create New Perfume'}
            </DialogTitle>
            <DialogDescription className="text-ivory-muted">
              All fields align with the Scentice 50ml catalog schema. Empty
              optional image slots are automatically stored as null.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePerfume} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="perfume-name"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Fragrance Name <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-name"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Aura Oud"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                {formErrors.name ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.name}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="perfume-collection"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Collection
                </label>
                <Select
                  value={formState.collection_id}
                  onValueChange={(val) =>
                    setFormState((prev) => ({ ...prev, collection_id: val }))
                  }
                >
                  <SelectTrigger
                    id="perfume-collection"
                    className="border-ivory-border bg-ivory-bg text-ivory-ink"
                  >
                    <SelectValue placeholder="Standalone" />
                  </SelectTrigger>
                  <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                    <SelectItem value={NONE_SENTINEL}>
                      None (Standalone)
                    </SelectItem>
                    {collections.map((col) => (
                      <SelectItem key={col.id} value={String(col.id)}>
                        {col.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="perfume-scent-group"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Scent Family <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-scent-group"
                  value={formState.scent_group}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      scent_group: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {SCENT_GROUP_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setFormState((prev) => ({
                          ...prev,
                          scent_group: preset,
                        }))
                      }
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]',
                        formState.scent_group === preset
                          ? 'border-gold-accent bg-gold-accent/15 text-gold-ink'
                          : 'border-ivory-border bg-ivory-surface text-ivory-muted hover:text-ivory-ink'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {formErrors.scent_group ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.scent_group}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="perfume-intensity"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Concentration <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-intensity"
                  value={formState.intensity}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      intensity: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {INTENSITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setFormState((prev) => ({
                          ...prev,
                          intensity: preset,
                        }))
                      }
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]',
                        formState.intensity === preset
                          ? 'border-gold-accent bg-gold-accent/15 text-gold-ink'
                          : 'border-ivory-border bg-ivory-surface text-ivory-muted hover:text-ivory-ink'
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {formErrors.intensity ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.intensity}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="perfume-price"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Price (PKR) <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-price"
                  type="number"
                  min={1}
                  step="1"
                  value={formState.price_pkr}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      price_pkr: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                />
                {formErrors.price_pkr ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.price_pkr}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="perfume-stock"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Stock Quantity <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-stock"
                  type="number"
                  min={0}
                  max={10000}
                  step="1"
                  value={formState.stock_quantity}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      stock_quantity: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                />
                {formErrors.stock_quantity ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.stock_quantity}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Product Description Narrative */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="perfume-description"
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Product Description
                </label>
                <span className="font-mono text-[10px] text-ivory-muted">
                  {formState.description.trim().length} / 2000
                </span>
              </div>
              <textarea
                id="perfume-description"
                rows={3}
                maxLength={2000}
                value={formState.description}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                placeholder="Describe the opening, dry-down, inspirations, and wear profile displayed on the Product Detail page..."
                className="w-full rounded-lg border border-ivory-border bg-ivory-bg px-3.5 py-2.5 text-sm text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
              />
              {formErrors.description ? (
                <p className="mt-1 text-xs text-[#B91C1C]">
                  {formErrors.description}
                </p>
              ) : null}
            </div>

            {/* Olfactory Pyramid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="perfume-top-note"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Top Notes <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-top-note"
                  value={formState.top_note}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      top_note: e.target.value,
                    }))
                  }
                  placeholder="Saffron, Bergamot"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                {formErrors.top_note ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.top_note}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="perfume-heart-note"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Heart Notes <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-heart-note"
                  value={formState.heart_note}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      heart_note: e.target.value,
                    }))
                  }
                  placeholder="Agarwood, Rose"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                {formErrors.heart_note ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.heart_note}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="perfume-base-note"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Base Notes <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="perfume-base-note"
                  value={formState.base_note}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      base_note: e.target.value,
                    }))
                  }
                  placeholder="Amber, Sandalwood"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
                {formErrors.base_note ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.base_note}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Performance Sliders */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-ivory-border bg-ivory-surface p-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink">
                    Longevity Rating
                  </span>
                  <span className="font-mono font-semibold text-gold-ink">
                    {formState.longevity_rating} / 10
                  </span>
                </div>
                <Slider
                  min={1}
                  max={10}
                  step={1}
                  value={[formState.longevity_rating]}
                  onValueChange={([val]) =>
                    setFormState((prev) => ({
                      ...prev,
                      longevity_rating: val ?? 8,
                    }))
                  }
                  aria-label="Longevity rating"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink">
                    Sillage Rating
                  </span>
                  <span className="font-mono font-semibold text-gold-ink">
                    {formState.sillage_rating} / 10
                  </span>
                </div>
                <Slider
                  min={1}
                  max={10}
                  step={1}
                  value={[formState.sillage_rating]}
                  onValueChange={([val]) =>
                    setFormState((prev) => ({
                      ...prev,
                      sillage_rating: val ?? 8,
                    }))
                  }
                  aria-label="Sillage rating"
                />
              </div>
            </div>

            {/* Imagery Pickers */}
            <ImageFieldPicker
              id="perfume-img-1"
              label="Primary Image URL"
              required
              value={formState.image_url}
              onChange={(val) =>
                setFormState((prev) => ({ ...prev, image_url: val }))
              }
              placeholder="/static/images/aura_oud.png"
              error={formErrors.image_url}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ImageFieldPicker
                id="perfume-img-2"
                label="Secondary Image (Optional)"
                value={formState.image_url_2}
                onChange={(val) =>
                  setFormState((prev) => ({ ...prev, image_url_2: val }))
                }
                placeholder="/static/images/aura_oud_studio.png"
                error={formErrors.image_url_2}
              />

              <ImageFieldPicker
                id="perfume-img-3"
                label="Lifestyle Image (Optional)"
                value={formState.image_url_3}
                onChange={(val) =>
                  setFormState((prev) => ({ ...prev, image_url_3: val }))
                }
                placeholder="/static/images/aura_oud_lifestyle.png"
                error={formErrors.image_url_3}
              />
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
                  : editingPerfume
                    ? 'Save Changes'
                    : 'Create Perfume'}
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
            <DialogTitle>Delete Perfume</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Removing this fragrance deletes it and its associated customer
              reviews from the catalog.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="rounded-xl border border-ivory-border bg-ivory-surface p-3.5 text-xs">
              <p className="font-serif text-base font-medium text-ivory-ink">
                {deleteTarget.name}
              </p>
              <p className="mt-1 text-ivory-muted">
                {deleteTarget.scent_group} &middot;{' '}
                {formatPKR(deleteTarget.price_pkr)} &middot; Stock:{' '}
                {deleteTarget.stock_quantity}
              </p>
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
