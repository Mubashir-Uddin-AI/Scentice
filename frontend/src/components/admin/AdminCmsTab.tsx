import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useToast } from '@/components/common/ToastViewport';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ApiError,
  adminSaveLayout,
  adminUpdatePage,
  fetchCmsComponents,
  fetchLayout,
  fetchPageContent,
  safeGoogleMapsEmbedUrl,
  safeUrl,
} from '@/lib/api';
import { STATIC_IMAGE_ASSETS } from '@/lib/metadata';
import { cn } from '@/lib/utils';
import type {
  AboutPageContent,
  CmsComponentRegistryItem,
  ContactPageContent,
  LayoutUpdateInput,
  PageKey,
  PoliciesPageContent,
} from '@/types/api';

export interface AdminCmsTabProps {
  onSessionExpired: () => void;
}

const CMS_ROUTES = [
  { route: '/', label: 'Storefront (/)' },
  { route: '/collections', label: 'Collections (/collections)' },
  { route: '/about', label: 'About (/about)' },
  { route: '/contact', label: 'Contact (/contact)' },
  { route: '/policies', label: 'Policies (/policies)' },
] as const;

const PAGE_KEYS: ReadonlyArray<{ key: PageKey; label: string }> = [
  { key: 'about', label: 'About Page (about)' },
  { key: 'contact', label: 'Contact & Showroom (contact)' },
  { key: 'policies', label: 'Policies & Security (policies)' },
];

interface SchemaPropertySpec {
  type?: string;
  title?: string;
  default?: unknown;
  enum?: string[];
}

interface EditableComponentItem {
  localKey: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  contentText: string;
  jsonMode: boolean;
  jsonError: string | null;
}

const DEFAULT_ABOUT_CONTENT: AboutPageContent = {
  story_title: 'Every Scent Tells A Story',
  paragraphs: [''],
  stats: [{ number: '8', label: 'Signature Scents' }],
  founder_message: '',
};

const DEFAULT_CONTACT_CONTENT: ContactPageContent = {
  phone: '',
  whatsapp: '',
  instagram: '',
  email: '',
  address: '',
  timings: '',
  map_embed: '',
};

const DEFAULT_POLICIES_CONTENT: PoliciesPageContent = {
  shipping: { title: 'Shipping Policy', content: '' },
  returns: { title: 'Exchange & Return Policy', content: '' },
  privacy: { title: 'Privacy & Security Policy', content: '' },
};

function createLocalKey(): string {
  return `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildDefaultContentFromSchema(
  registryItem?: CmsComponentRegistryItem
): Record<string, unknown> {
  const schema = registryItem?.schema as
    | { properties?: Record<string, SchemaPropertySpec> }
    | undefined;
  const props = schema?.properties;
  if (!props || typeof props !== 'object') return {};

  const result: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(props)) {
    if (spec && 'default' in spec && spec.default !== undefined) {
      result[key] = spec.default;
    } else if (spec?.type === 'boolean') {
      result[key] = true;
    } else if (spec?.type === 'integer' || spec?.type === 'number') {
      result[key] = 0;
    } else if (spec?.type === 'array') {
      result[key] = [];
    } else {
      result[key] = '';
    }
  }
  return result;
}

function tryParseJsonObject(
  raw: string
): { value: Record<string, unknown> | null; error: string | null } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        value: null,
        error: 'Component content must be a valid JSON object ({...}).',
      };
    }
    return { value: parsed as Record<string, unknown>, error: null };
  } catch (err: unknown) {
    return {
      value: null,
      error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
    };
  }
}

export function AdminCmsTab({ onSessionExpired }: AdminCmsTabProps) {
  const toast = useToast();

  // -------------------------------------------------------------------------
  // Sub-tab 1: Visual Page Layouts (/api/layout)
  // -------------------------------------------------------------------------
  const [selectedRoute, setSelectedRoute] = useState<string>('/');
  const [registry, setRegistry] = useState<CmsComponentRegistryItem[]>([]);
  const registryRef = useRef<CmsComponentRegistryItem[]>([]);
  const [layoutLoading, setLayoutLoading] = useState(true);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [layoutSaving, setLayoutSaving] = useState(false);

  const [pageTitle, setPageTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoKeywords, setSeoKeywords] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [components, setComponents] = useState<EditableComponentItem[]>([]);
  const [componentToAdd, setComponentToAdd] = useState<string>('');

  const registryByName = useMemo(() => {
    const map = new Map<string, CmsComponentRegistryItem>();
    for (const item of registry) {
      map.set(item.name, item);
    }
    return map;
  }, [registry]);

  const loadLayoutRoute = useCallback(
    async (route: string) => {
      setLayoutLoading(true);
      setLayoutError(null);
      try {
        const [registryRes, layoutRes] = await Promise.allSettled([
          registryRef.current.length > 0
            ? Promise.resolve(registryRef.current)
            : fetchCmsComponents(),
          fetchLayout(route),
        ]);

        if (registryRes.status === 'fulfilled') {
          const normalizedRegistry = Array.isArray(registryRes.value)
            ? registryRes.value
            : [];
          if (registryRef.current.length === 0) {
            registryRef.current = normalizedRegistry;
            setRegistry(normalizedRegistry);
            setComponentToAdd((prev) =>
              prev || normalizedRegistry[0]?.name || ''
            );
          }
        }

        if (layoutRes.status === 'rejected') {
          throw layoutRes.reason;
        }

        const layout = layoutRes.value;
        setPageTitle(layout.page.title || '');
        setSeoDescription(layout.page.seo_description || '');
        setSeoKeywords(layout.page.seo_keywords || '');
        setIsPublished(true);
        setComponents(
          (layout.components || []).map((cmp) => ({
            localKey: `${cmp.id}-${createLocalKey()}`,
            name: cmp.name,
            sort_order: cmp.sort_order,
            is_active: true,
            contentText: JSON.stringify(cmp.content ?? {}, null, 2),
            jsonMode: false,
            jsonError: null,
          }))
        );
      } catch (err: unknown) {
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired();
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setPageTitle(`Scentice — ${route}`);
          setSeoDescription('');
          setSeoKeywords('');
          setIsPublished(true);
          setComponents([]);
          setLayoutError(
            `No layout exists yet for ${route}. Configure metadata/components below and save to initialize it.`
          );
        } else {
          setLayoutError(
            err instanceof Error
              ? err.message
              : 'Unable to load route layout configuration.'
          );
        }
      } finally {
        setLayoutLoading(false);
      }
    },
    [onSessionExpired]
  );

  useEffect(() => {
    void loadLayoutRoute(selectedRoute);
  }, [selectedRoute, loadLayoutRoute]);

  const updateComponentItem = (
    localKey: string,
    updater: (item: EditableComponentItem) => EditableComponentItem
  ) => {
    setComponents((prev) =>
      prev.map((item) => (item.localKey === localKey ? updater(item) : item))
    );
  };

  const handleFieldChange = (
    localKey: string,
    fieldKey: string,
    nextVal: unknown
  ) => {
    updateComponentItem(localKey, (item) => {
      const parsed = tryParseJsonObject(item.contentText);
      const currentObj = parsed.value ?? {};
      const updatedObj = { ...currentObj, [fieldKey]: nextVal };
      return {
        ...item,
        contentText: JSON.stringify(updatedObj, null, 2),
        jsonError: null,
      };
    });
  };

  const handleMoveComponent = (index: number, direction: -1 | 1) => {
    setComponents((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next.map((item, idx) => ({
        ...item,
        sort_order: (idx + 1) * 10,
      }));
    });
  };

  const handleAddComponent = () => {
    if (!componentToAdd) return;
    const spec = registryByName.get(componentToAdd);
    const defaults = buildDefaultContentFromSchema(spec);
    const maxSort = components.reduce(
      (max, item) => Math.max(max, item.sort_order),
      0
    );

    setComponents((prev) => [
      ...prev,
      {
        localKey: createLocalKey(),
        name: componentToAdd,
        sort_order: maxSort + 10,
        is_active: true,
        contentText: JSON.stringify(defaults, null, 2),
        jsonMode: false,
        jsonError: null,
      },
    ]);
    toast.info(`Added ${componentToAdd} component to ${selectedRoute}.`);
  };

  const handleSaveLayout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = pageTitle.trim();
    if (!trimmedTitle) {
      toast.error('Page title is required.');
      return;
    }

    let hasJsonErrors = false;
    const validatedComponents: LayoutUpdateInput['components'] = [];
    const nextState = components.map((item) => {
      const parsed = tryParseJsonObject(item.contentText);
      if (!parsed.value) {
        hasJsonErrors = true;
        return {
          ...item,
          jsonMode: true,
          jsonError: parsed.error || 'Invalid JSON object.',
        };
      }
      validatedComponents.push({
        name: item.name,
        sort_order: Number(item.sort_order) || 0,
        content: parsed.value,
        is_active: item.is_active,
      });
      return { ...item, jsonError: null };
    });

    setComponents(nextState);
    if (hasJsonErrors) {
      toast.error(
        'Fix the highlighted JSON syntax error(s) before saving the layout.'
      );
      return;
    }

    const payload: LayoutUpdateInput = {
      route: selectedRoute,
      page: {
        title: trimmedTitle,
        seo_description: seoDescription.trim() || null,
        seo_keywords: seoKeywords.trim() || null,
        is_published: isPublished,
      },
      components: validatedComponents,
    };

    setLayoutSaving(true);
    try {
      const result = await adminSaveLayout(payload, 'PUT');
      toast.success(
        result.message || `Layout for ${selectedRoute} saved successfully.`
      );
      await loadLayoutRoute(selectedRoute);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to save page layout.'
      );
    } finally {
      setLayoutSaving(false);
    }
  };

  // -------------------------------------------------------------------------
  // Sub-tab 2: Structured Page Content (/api/pages/{key})
  // -------------------------------------------------------------------------
  const [selectedPageKey, setSelectedPageKey] = useState<PageKey>('about');
  const [pageContentTitle, setPageContentTitle] = useState('');
  const [aboutData, setAboutData] = useState<AboutPageContent>(
    DEFAULT_ABOUT_CONTENT
  );
  const [contactData, setContactData] = useState<ContactPageContent>(
    DEFAULT_CONTACT_CONTENT
  );
  const [policiesData, setPoliciesData] = useState<PoliciesPageContent>(
    DEFAULT_POLICIES_CONTENT
  );
  const [rawPageJsonMode, setRawPageJsonMode] = useState(false);
  const [rawPageJsonText, setRawPageJsonText] = useState('');
  const [rawPageJsonError, setRawPageJsonError] = useState<string | null>(null);
  const [pageContentLoading, setPageContentLoading] = useState(true);
  const [pageContentError, setPageContentError] = useState<string | null>(null);
  const [pageContentSaving, setPageContentSaving] = useState(false);

  const loadStructuredPage = useCallback(
    async (key: PageKey) => {
      setPageContentLoading(true);
      setPageContentError(null);
      setRawPageJsonError(null);
      try {
        const res = await fetchPageContent(key);
        setPageContentTitle(res.title || '');
        const parsedRaw: unknown = JSON.parse(res.content_json || '{}');
        const obj =
          parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)
            ? (parsedRaw as Record<string, unknown>)
            : {};

        setRawPageJsonText(JSON.stringify(obj, null, 2));

        if (key === 'about') {
          setAboutData({
            story_title:
              typeof obj.story_title === 'string' ? obj.story_title : '',
            paragraphs: Array.isArray(obj.paragraphs)
              ? obj.paragraphs.map((p) => String(p))
              : [''],
            stats: Array.isArray(obj.stats)
              ? obj.stats.map((s) => {
                  const rec =
                    s && typeof s === 'object'
                      ? (s as Record<string, unknown>)
                      : {};
                  return {
                    number: String(rec.number ?? ''),
                    label: String(rec.label ?? ''),
                  };
                })
              : [],
            founder_message:
              typeof obj.founder_message === 'string'
                ? obj.founder_message
                : '',
          });
        } else if (key === 'contact') {
          setContactData({
            phone: typeof obj.phone === 'string' ? obj.phone : '',
            whatsapp: typeof obj.whatsapp === 'string' ? obj.whatsapp : '',
            instagram: typeof obj.instagram === 'string' ? obj.instagram : '',
            email: typeof obj.email === 'string' ? obj.email : '',
            address: typeof obj.address === 'string' ? obj.address : '',
            timings: typeof obj.timings === 'string' ? obj.timings : '',
            map_embed: typeof obj.map_embed === 'string' ? obj.map_embed : '',
          });
        } else {
          const shippingRec =
            obj.shipping && typeof obj.shipping === 'object'
              ? (obj.shipping as Record<string, unknown>)
              : {};
          const returnsRec =
            obj.returns && typeof obj.returns === 'object'
              ? (obj.returns as Record<string, unknown>)
              : {};
          const privacyRec =
            obj.privacy && typeof obj.privacy === 'object'
              ? (obj.privacy as Record<string, unknown>)
              : {};
          setPoliciesData({
            shipping: {
              title: String(shippingRec.title ?? 'Shipping Policy'),
              content: String(shippingRec.content ?? ''),
            },
            returns: {
              title: String(returnsRec.title ?? 'Exchange & Return Policy'),
              content: String(returnsRec.content ?? ''),
            },
            privacy: {
              title: String(privacyRec.title ?? 'Privacy & Security Policy'),
              content: String(privacyRec.content ?? ''),
            },
          });
        }
      } catch (err: unknown) {
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired();
          return;
        }
        setPageContentError(
          err instanceof Error
            ? err.message
            : `Unable to load ${key} page content.`
        );
      } finally {
        setPageContentLoading(false);
      }
    },
    [onSessionExpired]
  );

  useEffect(() => {
    void loadStructuredPage(selectedPageKey);
  }, [selectedPageKey, loadStructuredPage]);

  const currentStructuredObject = useMemo(() => {
    if (selectedPageKey === 'about') return aboutData;
    if (selectedPageKey === 'contact') return contactData;
    return policiesData;
  }, [selectedPageKey, aboutData, contactData, policiesData]);

  const handleToggleRawPageJson = () => {
    if (!rawPageJsonMode) {
      setRawPageJsonText(JSON.stringify(currentStructuredObject, null, 2));
      setRawPageJsonError(null);
      setRawPageJsonMode(true);
      return;
    }

    const parsed = tryParseJsonObject(rawPageJsonText);
    if (!parsed.value) {
      setRawPageJsonError(parsed.error || 'Invalid JSON object.');
      toast.error('Fix JSON syntax before switching back to form view.');
      return;
    }

    const obj = parsed.value;
    if (selectedPageKey === 'about') {
      setAboutData({
        story_title:
          typeof obj.story_title === 'string' ? obj.story_title : '',
        paragraphs: Array.isArray(obj.paragraphs)
          ? obj.paragraphs.map((p) => String(p))
          : [],
        stats: Array.isArray(obj.stats)
          ? obj.stats.map((s) => {
              const rec =
                s && typeof s === 'object'
                  ? (s as Record<string, unknown>)
                  : {};
              return {
                number: String(rec.number ?? ''),
                label: String(rec.label ?? ''),
              };
            })
          : [],
        founder_message:
          typeof obj.founder_message === 'string' ? obj.founder_message : '',
      });
    } else if (selectedPageKey === 'contact') {
      setContactData({
        phone: String(obj.phone ?? ''),
        whatsapp: String(obj.whatsapp ?? ''),
        instagram: String(obj.instagram ?? ''),
        email: String(obj.email ?? ''),
        address: String(obj.address ?? ''),
        timings: String(obj.timings ?? ''),
        map_embed: String(obj.map_embed ?? ''),
      });
    } else {
      const shipping =
        obj.shipping && typeof obj.shipping === 'object'
          ? (obj.shipping as Record<string, unknown>)
          : {};
      const returns =
        obj.returns && typeof obj.returns === 'object'
          ? (obj.returns as Record<string, unknown>)
          : {};
      const privacy =
        obj.privacy && typeof obj.privacy === 'object'
          ? (obj.privacy as Record<string, unknown>)
          : {};
      setPoliciesData({
        shipping: {
          title: String(shipping.title ?? 'Shipping Policy'),
          content: String(shipping.content ?? ''),
        },
        returns: {
          title: String(returns.title ?? 'Exchange & Return Policy'),
          content: String(returns.content ?? ''),
        },
        privacy: {
          title: String(privacy.title ?? 'Privacy & Security Policy'),
          content: String(privacy.content ?? ''),
        },
      });
    }

    setRawPageJsonError(null);
    setRawPageJsonMode(false);
  };

  const handleSaveStructuredPage = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const trimmedTitle = pageContentTitle.trim();
    if (trimmedTitle.length < 2 || trimmedTitle.length > 200) {
      toast.error('Page title must be between 2 and 200 characters.');
      return;
    }

    let contentJsonToSave = '';
    if (rawPageJsonMode) {
      const parsed = tryParseJsonObject(rawPageJsonText);
      if (!parsed.value) {
        setRawPageJsonError(parsed.error || 'Invalid JSON object.');
        toast.error('Please fix the JSON syntax error before saving.');
        return;
      }
      setRawPageJsonError(null);
      contentJsonToSave = JSON.stringify(parsed.value);
    } else {
      contentJsonToSave = JSON.stringify(currentStructuredObject);
    }

    setPageContentSaving(true);
    try {
      await adminUpdatePage(selectedPageKey, {
        title: trimmedTitle,
        content_json: contentJsonToSave,
      });
      toast.success(`Saved "${selectedPageKey}" page content.`);
      await loadStructuredPage(selectedPageKey);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to save page content.'
      );
    } finally {
      setPageContentSaving(false);
    }
  };

  const isMapEmbedValid =
    !contactData.map_embed.trim() ||
    Boolean(safeGoogleMapsEmbedUrl(contactData.map_embed));

  return (
    <div className="space-y-6">
      <div className="border-b border-ivory-border pb-5">
        <p className="eyebrow-label text-gold-ink">Content &amp; Architecture</p>
        <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
          CMS &amp; Pages Studio
        </h2>
        <p className="mt-1 text-sm text-ivory-muted">
          Manage route-level page layouts and structured editorial copy safely
          with schema validation.
        </p>
      </div>

      <Tabs defaultValue="layouts" className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto border-b border-ivory-border">
          <TabsTrigger
            value="layouts"
            className="gap-2 text-ivory-muted data-[state=active]:border-gold-ink data-[state=active]:text-ivory-ink"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Visual Page Layouts</span>
          </TabsTrigger>
          <TabsTrigger
            value="pages"
            className="gap-2 text-ivory-muted data-[state=active]:border-gold-ink data-[state=active]:text-ivory-ink"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Structured Page Content</span>
          </TabsTrigger>
        </TabsList>

        {/* Sub-Tab 1: Visual Page Layouts (/api/layout) */}
        <TabsContent value="layouts" className="mt-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border border-ivory-border bg-ivory-elevated p-4">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="cms-route-select"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
              >
                Target Route
              </label>
              <Select value={selectedRoute} onValueChange={setSelectedRoute}>
                <SelectTrigger
                  id="cms-route-select"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                  {CMS_ROUTES.map((item) => (
                    <SelectItem key={item.route} value={item.route}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadLayoutRoute(selectedRoute)}
              disabled={layoutLoading}
              className="h-11 border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', layoutLoading && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Reload Route</span>
            </Button>
          </div>

          {layoutError ? (
            <div
              role="alert"
              className="border border-amber-600/30 bg-amber-50/70 p-4 text-xs text-[#B45309]"
            >
              {layoutError}
            </div>
          ) : null}

          {layoutLoading ? (
            <div className="space-y-4">
              <div className="h-44 animate-pulse border border-ivory-border bg-ivory-elevated" />
              <div className="h-56 animate-pulse border border-ivory-border bg-ivory-elevated" />
            </div>
          ) : (
            <form onSubmit={handleSaveLayout} className="space-y-6">
              {/* Page SEO Metadata */}
              <section className="border border-ivory-border bg-ivory-elevated p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-border pb-3">
                  <div>
                    <p className="eyebrow-label text-gold-ink">Route Metadata</p>
                    <h3 className="font-serif text-xl text-ivory-ink">
                      {selectedRoute}
                    </h3>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ivory-ink">
                    <input
                      type="checkbox"
                      checked={isPublished}
                      onChange={(e) => setIsPublished(e.target.checked)}
                      className="h-4 w-4 accent-[#9A7414]"
                    />
                    <span>Published</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="layout-page-title"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                    >
                      Page Title <span className="text-[#B91C1C]">*</span>
                    </label>
                    <Input
                      id="layout-page-title"
                      value={pageTitle}
                      onChange={(e) => setPageTitle(e.target.value)}
                      maxLength={200}
                      required
                      className="border-ivory-border bg-ivory-bg text-ivory-ink"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-seo-keywords"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                    >
                      SEO Keywords
                    </label>
                    <Input
                      id="layout-seo-keywords"
                      value={seoKeywords}
                      onChange={(e) => setSeoKeywords(e.target.value)}
                      maxLength={1000}
                      placeholder="scentice, perfume, oud, amber"
                      className="border-ivory-border bg-ivory-bg text-ivory-ink"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="layout-seo-desc"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                  >
                    SEO Description
                  </label>
                  <textarea
                    id="layout-seo-desc"
                    rows={2}
                    maxLength={1000}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    className="w-full rounded-none border border-ivory-border bg-ivory-bg px-3.5 py-2 text-sm text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                  />
                </div>
              </section>

              {/* Components Stack */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl text-ivory-ink">
                      Active Components ({components.length})
                    </h3>
                    <p className="text-xs text-ivory-muted">
                      Edit component fields visually or switch any block to
                      validated JSON mode.
                    </p>
                  </div>

                  {registry.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <Select
                        value={componentToAdd}
                        onValueChange={setComponentToAdd}
                      >
                        <SelectTrigger
                          aria-label="Select component to add"
                          className="h-9 w-40 border-ivory-border bg-ivory-elevated text-xs text-ivory-ink"
                        >
                          <SelectValue placeholder="Component" />
                        </SelectTrigger>
                        <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                          {registry.map((reg) => (
                            <SelectItem key={reg.name} value={reg.name}>
                              {reg.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddComponent}
                        className="h-9 border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Block</span>
                      </Button>
                    </div>
                  ) : null}
                </div>

                {components.length === 0 ? (
                  <div className="border border-ivory-border bg-ivory-elevated p-8 text-center text-xs text-ivory-muted">
                    No components assigned to this route yet. Add a registered
                    component block above.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {components.map((comp, index) => {
                      const regItem = registryByName.get(comp.name);
                      const schemaObj = regItem?.schema as
                        | { properties?: Record<string, SchemaPropertySpec> }
                        | undefined;
                      const properties = schemaObj?.properties ?? {};
                      const parsed = tryParseJsonObject(comp.contentText);
                      const parsedObj = parsed.value ?? {};

                      const primitiveKeys = Object.keys(properties).filter(
                        (k) => properties[k]?.type !== 'array'
                      );
                      const arrayKeys = Object.keys(properties).filter(
                        (k) => properties[k]?.type === 'array'
                      );
                      const extraKeys = Object.keys(parsedObj).filter(
                        (k) => !(k in properties)
                      );

                      return (
                        <article
                          key={comp.localKey}
                          className={cn(
                            'border bg-ivory-elevated p-5 space-y-4',
                            comp.jsonError
                              ? 'border-[#B91C1C]'
                              : 'border-ivory-border'
                          )}
                        >
                          {/* Component Card Header */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-border pb-3">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <Badge variant="gold">{comp.name}</Badge>
                              <span className="font-mono text-xs text-ivory-muted">
                                Order #{comp.sort_order}
                              </span>
                              {regItem?.description ? (
                                <span className="text-xs text-ivory-muted">
                                  &mdash; {regItem.description}
                                </span>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <label className="mr-2 flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-ivory-ink">
                                <input
                                  type="checkbox"
                                  checked={comp.is_active}
                                  onChange={(e) =>
                                    updateComponentItem(comp.localKey, (cur) => ({
                                      ...cur,
                                      is_active: e.target.checked,
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-[#9A7414]"
                                />
                                <span>Active</span>
                              </label>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  updateComponentItem(comp.localKey, (cur) => ({
                                    ...cur,
                                    jsonMode: !cur.jsonMode,
                                  }))
                                }
                                className="h-8 border-ivory-border bg-ivory-bg px-2.5 text-[11px] text-ivory-ink"
                              >
                                {comp.jsonMode ? (
                                  <>
                                    <SlidersHorizontal
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>Fields</span>
                                  </>
                                ) : (
                                  <>
                                    <Code2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>JSON</span>
                                  </>
                                )}
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                disabled={index === 0}
                                aria-label={`Move ${comp.name} up`}
                                onClick={() => handleMoveComponent(index, -1)}
                                className="h-8 w-8 border-ivory-border bg-ivory-bg text-ivory-ink"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                disabled={index === components.length - 1}
                                aria-label={`Move ${comp.name} down`}
                                onClick={() => handleMoveComponent(index, 1)}
                                className="h-8 w-8 border-ivory-border bg-ivory-bg text-ivory-ink"
                              >
                                <ArrowDown
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={`Remove ${comp.name} block`}
                                onClick={() =>
                                  setComponents((prev) =>
                                    prev.filter(
                                      (item) => item.localKey !== comp.localKey
                                    )
                                  )
                                }
                                className="h-8 w-8 border-ivory-border bg-ivory-bg text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </div>

                          {comp.jsonMode || !parsed.value ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-ivory-muted">
                                <span>Component Content JSON</span>
                                <span className="font-mono">
                                  sort_order: {comp.sort_order}
                                </span>
                              </div>
                              <textarea
                                rows={8}
                                value={comp.contentText}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const check = tryParseJsonObject(raw);
                                  updateComponentItem(comp.localKey, (cur) => ({
                                    ...cur,
                                    contentText: raw,
                                    jsonError: check.error,
                                  }));
                                }}
                                aria-label={`${comp.name} content JSON`}
                                className="w-full rounded-none border border-ivory-border bg-ivory-bg p-3 font-mono text-xs leading-relaxed text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                              />
                              {comp.jsonError ? (
                                <p className="text-xs font-medium text-[#B91C1C]">
                                  JSON Error: {comp.jsonError}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {[...primitiveKeys, ...extraKeys].map(
                                  (fieldKey) => {
                                    const spec = properties[fieldKey];
                                    const rawValue = parsedObj[fieldKey];
                                    const label = spec?.title || fieldKey;

                                    if (
                                      spec?.type === 'boolean' ||
                                      typeof rawValue === 'boolean'
                                    ) {
                                      return (
                                        <label
                                          key={fieldKey}
                                          className="flex cursor-pointer items-center gap-2.5 border border-ivory-border bg-ivory-surface px-3.5 py-2.5 text-xs font-medium text-ivory-ink"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={Boolean(rawValue)}
                                            onChange={(e) =>
                                              handleFieldChange(
                                                comp.localKey,
                                                fieldKey,
                                                e.target.checked
                                              )
                                            }
                                            className="h-4 w-4 accent-[#9A7414]"
                                          />
                                          <span>{label}</span>
                                        </label>
                                      );
                                    }

                                    if (spec?.enum && spec.enum.length > 0) {
                                      return (
                                        <div key={fieldKey}>
                                          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                                            {label}
                                          </label>
                                          <Select
                                            value={String(
                                              rawValue ?? spec.default ?? spec.enum[0]
                                            )}
                                            onValueChange={(val) =>
                                              handleFieldChange(
                                                comp.localKey,
                                                fieldKey,
                                                val
                                              )
                                            }
                                          >
                                            <SelectTrigger className="border-ivory-border bg-ivory-bg text-ivory-ink">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                                              {spec.enum
                                                .filter((opt) => opt.length > 0)
                                                .map((opt) => (
                                                  <SelectItem key={opt} value={opt}>
                                                    {opt}
                                                  </SelectItem>
                                                ))}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                      );
                                    }

                                    if (
                                      spec?.type === 'integer' ||
                                      spec?.type === 'number' ||
                                      typeof rawValue === 'number'
                                    ) {
                                      return (
                                        <div key={fieldKey}>
                                          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                                            {label}
                                          </label>
                                          <Input
                                            type="number"
                                            value={
                                              rawValue !== undefined &&
                                              rawValue !== null
                                                ? String(rawValue)
                                                : ''
                                            }
                                            onChange={(e) =>
                                              handleFieldChange(
                                                comp.localKey,
                                                fieldKey,
                                                Number(e.target.value || 0)
                                              )
                                            }
                                            className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                                          />
                                        </div>
                                      );
                                    }

                                    if (
                                      typeof rawValue === 'object' &&
                                      rawValue !== null
                                    ) {
                                      return null;
                                    }

                                    const strVal =
                                      rawValue !== undefined && rawValue !== null
                                        ? String(rawValue)
                                        : '';
                                    const isImageField =
                                      fieldKey.includes('image_url');
                                    const isLongText =
                                      strVal.length > 90 ||
                                      fieldKey.includes('description') ||
                                      fieldKey.includes('subtitle') ||
                                      fieldKey.includes('content') ||
                                      fieldKey.includes('message');

                                    return (
                                      <div
                                        key={fieldKey}
                                        className={cn(
                                          isLongText && 'sm:col-span-2'
                                        )}
                                      >
                                        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                                          {label}
                                        </label>

                                        {isImageField ? (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                              <Select
                                                value={
                                                  STATIC_IMAGE_ASSETS.some(
                                                    (a) => a.url === strVal
                                                  )
                                                    ? strVal
                                                    : '__custom__'
                                                }
                                                onValueChange={(picked) => {
                                                  if (picked !== '__custom__') {
                                                    handleFieldChange(
                                                      comp.localKey,
                                                      fieldKey,
                                                      picked
                                                    );
                                                  }
                                                }}
                                              >
                                                <SelectTrigger className="h-9 border-ivory-border bg-ivory-bg text-xs text-ivory-ink">
                                                  <SelectValue placeholder="Choose asset..." />
                                                </SelectTrigger>
                                                <SelectContent className="surface-ivory max-h-60 border-ivory-border bg-ivory-elevated text-ivory-ink">
                                                  <SelectItem value="__custom__">
                                                    Custom Path
                                                  </SelectItem>
                                                  {STATIC_IMAGE_ASSETS.map(
                                                    (asset) => (
                                                      <SelectItem
                                                        key={asset.url}
                                                        value={asset.url}
                                                      >
                                                        {asset.label}
                                                      </SelectItem>
                                                    )
                                                  )}
                                                </SelectContent>
                                              </Select>
                                              {safeUrl(strVal) ? (
                                                <img
                                                  src={
                                                    safeUrl(strVal) || undefined
                                                  }
                                                  alt=""
                                                  className="h-9 w-12 shrink-0 border border-ivory-border object-cover"
                                                />
                                              ) : null}
                                            </div>
                                            <Input
                                              value={strVal}
                                              onChange={(e) =>
                                                handleFieldChange(
                                                  comp.localKey,
                                                  fieldKey,
                                                  e.target.value
                                                )
                                              }
                                              className="h-9 border-ivory-border bg-ivory-bg font-mono text-xs text-ivory-ink"
                                            />
                                          </div>
                                        ) : isLongText ? (
                                          <textarea
                                            rows={3}
                                            value={strVal}
                                            onChange={(e) =>
                                              handleFieldChange(
                                                comp.localKey,
                                                fieldKey,
                                                e.target.value
                                              )
                                            }
                                            className="w-full rounded-none border border-ivory-border bg-ivory-bg px-3 py-2 text-sm text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                                          />
                                        ) : (
                                          <Input
                                            value={strVal}
                                            onChange={(e) =>
                                              handleFieldChange(
                                                comp.localKey,
                                                fieldKey,
                                                e.target.value
                                              )
                                            }
                                            className="border-ivory-border bg-ivory-bg text-ivory-ink"
                                          />
                                        )}
                                      </div>
                                    );
                                  }
                                )}
                              </div>

                              {arrayKeys.length > 0 ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-3 text-xs text-ivory-muted">
                                  <span>
                                    Nested array fields (
                                    {arrayKeys.join(', ')}) are editable in
                                    JSON mode.
                                  </span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      updateComponentItem(
                                        comp.localKey,
                                        (cur) => ({ ...cur, jsonMode: true })
                                      )
                                    }
                                    className="h-7 border-ivory-border bg-ivory-surface px-2.5 text-[10px] text-ivory-ink"
                                  >
                                    <Code2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>Edit Arrays in JSON</span>
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="flex justify-end border-t border-ivory-border pt-4">
                <Button
                  type="submit"
                  disabled={layoutSaving}
                  className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {layoutSaving
                      ? 'Saving Layout...'
                      : `Save ${selectedRoute} Layout`}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </TabsContent>

        {/* Sub-Tab 2: Structured Page Content (/api/pages/{key}) */}
        <TabsContent value="pages" className="mt-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border border-ivory-border bg-ivory-elevated p-4">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="cms-page-key-select"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
              >
                Page Content Key
              </label>
              <Select
                value={selectedPageKey}
                onValueChange={(val) => setSelectedPageKey(val as PageKey)}
              >
                <SelectTrigger
                  id="cms-page-key-select"
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                  {PAGE_KEYS.map((item) => (
                    <SelectItem key={item.key} value={item.key}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleRawPageJson}
                className="h-11 border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{rawPageJsonMode ? 'Structured Form' : 'Raw JSON'}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadStructuredPage(selectedPageKey)}
                disabled={pageContentLoading}
                className="h-11 border-ivory-border bg-ivory-bg text-ivory-ink hover:border-gold-accent hover:text-gold-ink"
              >
                <RefreshCw
                  className={cn(
                    'h-3.5 w-3.5',
                    pageContentLoading && 'animate-spin'
                  )}
                  aria-hidden="true"
                />
                <span>Reload</span>
              </Button>
            </div>
          </div>

          {pageContentError ? (
            <div
              role="alert"
              className="border border-[#B91C1C]/30 bg-red-50/70 p-4 text-sm text-[#B91C1C]"
            >
              {pageContentError}
            </div>
          ) : null}

          {pageContentLoading ? (
            <div className="h-72 animate-pulse border border-ivory-border bg-ivory-elevated" />
          ) : (
            <form
              onSubmit={handleSaveStructuredPage}
              className="border border-ivory-border bg-ivory-elevated p-5 space-y-5"
            >
              <div>
                <label
                  htmlFor="structured-page-title"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Page Heading Title <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="structured-page-title"
                  value={pageContentTitle}
                  onChange={(e) => setPageContentTitle(e.target.value)}
                  maxLength={200}
                  required
                  className="border-ivory-border bg-ivory-bg text-ivory-ink"
                />
              </div>

              {rawPageJsonMode ? (
                <div className="space-y-2">
                  <label
                    htmlFor="structured-page-raw-json"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                  >
                    Page Content JSON
                  </label>
                  <textarea
                    id="structured-page-raw-json"
                    rows={14}
                    value={rawPageJsonText}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setRawPageJsonText(raw);
                      const check = tryParseJsonObject(raw);
                      setRawPageJsonError(check.error);
                    }}
                    className="w-full rounded-none border border-ivory-border bg-ivory-bg p-3.5 font-mono text-xs leading-relaxed text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                  />
                  {rawPageJsonError ? (
                    <p className="text-xs font-medium text-[#B91C1C]">
                      JSON Error: {rawPageJsonError}
                    </p>
                  ) : null}
                </div>
              ) : selectedPageKey === 'about' ? (
                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="about-story-title"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                    >
                      Story Title
                    </label>
                    <Input
                      id="about-story-title"
                      value={aboutData.story_title}
                      onChange={(e) =>
                        setAboutData((prev) => ({
                          ...prev,
                          story_title: e.target.value,
                        }))
                      }
                      className="border-ivory-border bg-ivory-bg text-ivory-ink"
                    />
                  </div>

                  {/* Paragraphs */}
                  <div className="space-y-3 border border-ivory-border bg-ivory-surface p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink">
                        Editorial Paragraphs ({aboutData.paragraphs.length})
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAboutData((prev) => ({
                            ...prev,
                            paragraphs: [...prev.paragraphs, ''],
                          }))
                        }
                        className="h-8 border-ivory-border bg-ivory-elevated text-ivory-ink"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>Add Paragraph</span>
                      </Button>
                    </div>
                    {aboutData.paragraphs.map((paragraph, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <textarea
                          rows={3}
                          value={paragraph}
                          onChange={(e) =>
                            setAboutData((prev) => ({
                              ...prev,
                              paragraphs: prev.paragraphs.map((p, i) =>
                                i === idx ? e.target.value : p
                              ),
                            }))
                          }
                          aria-label={`About paragraph ${idx + 1}`}
                          className="w-full rounded-none border border-ivory-border bg-ivory-elevated px-3 py-2 text-sm text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Remove paragraph ${idx + 1}`}
                          onClick={() =>
                            setAboutData((prev) => ({
                              ...prev,
                              paragraphs: prev.paragraphs.filter(
                                (_, i) => i !== idx
                              ),
                            }))
                          }
                          className="h-9 w-9 shrink-0 border-ivory-border bg-ivory-elevated text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Stats */}
                  <div className="space-y-3 border border-ivory-border bg-ivory-surface p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink">
                        House Highlights / Stats ({aboutData.stats.length})
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setAboutData((prev) => ({
                            ...prev,
                            stats: [...prev.stats, { number: '', label: '' }],
                          }))
                        }
                        className="h-8 border-ivory-border bg-ivory-elevated text-ivory-ink"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>Add Stat</span>
                      </Button>
                    </div>
                    {aboutData.stats.map((stat, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr_auto]"
                      >
                        <Input
                          value={stat.number}
                          onChange={(e) =>
                            setAboutData((prev) => ({
                              ...prev,
                              stats: prev.stats.map((item, i) =>
                                i === idx
                                  ? { ...item, number: e.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="50ml"
                          aria-label={`Stat value ${idx + 1}`}
                          className="border-ivory-border bg-ivory-elevated font-mono text-ivory-ink"
                        />
                        <Input
                          value={stat.label}
                          onChange={(e) =>
                            setAboutData((prev) => ({
                              ...prev,
                              stats: prev.stats.map((item, i) =>
                                i === idx
                                  ? { ...item, label: e.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="Premium Bottles"
                          aria-label={`Stat label ${idx + 1}`}
                          className="border-ivory-border bg-ivory-elevated text-ivory-ink"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Remove stat ${idx + 1}`}
                          onClick={() =>
                            setAboutData((prev) => ({
                              ...prev,
                              stats: prev.stats.filter((_, i) => i !== idx),
                            }))
                          }
                          className="h-11 w-11 border-ivory-border bg-ivory-elevated text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="about-founder-message"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                    >
                      Founder Manifesto
                    </label>
                    <textarea
                      id="about-founder-message"
                      rows={3}
                      value={aboutData.founder_message}
                      onChange={(e) =>
                        setAboutData((prev) => ({
                          ...prev,
                          founder_message: e.target.value,
                        }))
                      }
                      className="w-full rounded-none border border-ivory-border bg-ivory-bg px-3.5 py-2.5 text-sm text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                    />
                  </div>
                </div>
              ) : selectedPageKey === 'contact' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-phone"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Phone Number
                      </label>
                      <Input
                        id="contact-phone"
                        value={contactData.phone}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            phone: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-whatsapp"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        WhatsApp Number
                      </label>
                      <Input
                        id="contact-whatsapp"
                        value={contactData.whatsapp}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            whatsapp: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-email"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Support Email
                      </label>
                      <Input
                        id="contact-email"
                        type="email"
                        value={contactData.email}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg text-ivory-ink"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-instagram"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Instagram Handle
                      </label>
                      <Input
                        id="contact-instagram"
                        value={contactData.instagram}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            instagram: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg text-ivory-ink"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-address"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Showroom Address
                      </label>
                      <Input
                        id="contact-address"
                        value={contactData.address}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            address: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg text-ivory-ink"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contact-timings"
                        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Operating Hours
                      </label>
                      <Input
                        id="contact-timings"
                        value={contactData.timings}
                        onChange={(e) =>
                          setContactData((prev) => ({
                            ...prev,
                            timings: e.target.value,
                          }))
                        }
                        className="border-ivory-border bg-ivory-bg text-ivory-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="contact-map-embed"
                        className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                      >
                        Google Maps Embed HTTPS URL
                      </label>
                      {contactData.map_embed.trim() ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-medium',
                            isMapEmbedValid
                              ? 'text-[#15803D]'
                              : 'text-[#B91C1C]'
                          )}
                        >
                          <ShieldCheck
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {isMapEmbedValid
                            ? 'Verified HTTPS Maps Embed'
                            : 'Must start with https://www.google.com/maps/embed'}
                        </span>
                      ) : null}
                    </div>
                    <Input
                      id="contact-map-embed"
                      value={contactData.map_embed}
                      onChange={(e) =>
                        setContactData((prev) => ({
                          ...prev,
                          map_embed: e.target.value,
                        }))
                      }
                      className="border-ivory-border bg-ivory-bg font-mono text-xs text-ivory-ink"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {(['shipping', 'returns', 'privacy'] as const).map(
                    (sectionKey) => {
                      const section = policiesData[sectionKey];
                      return (
                        <div
                          key={sectionKey}
                          className="space-y-3 border border-ivory-border bg-ivory-surface p-4"
                        >
                          <p className="eyebrow-label text-gold-ink">
                            {sectionKey} Policy
                          </p>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                              Section Heading
                            </label>
                            <Input
                              value={section.title}
                              onChange={(e) =>
                                setPoliciesData((prev) => ({
                                  ...prev,
                                  [sectionKey]: {
                                    ...prev[sectionKey],
                                    title: e.target.value,
                                  },
                                }))
                              }
                              className="border-ivory-border bg-ivory-elevated text-ivory-ink"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                              Policy Copy
                            </label>
                            <textarea
                              rows={4}
                              value={section.content}
                              onChange={(e) =>
                                setPoliciesData((prev) => ({
                                  ...prev,
                                  [sectionKey]: {
                                    ...prev[sectionKey],
                                    content: e.target.value,
                                  },
                                }))
                              }
                              className="w-full rounded-none border border-ivory-border bg-ivory-elevated px-3.5 py-2.5 text-sm text-ivory-ink focus-visible:border-gold-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-accent"
                            />
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}

              <div className="flex justify-end border-t border-ivory-border pt-4">
                <Button
                  type="submit"
                  disabled={pageContentSaving}
                  className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {pageContentSaving
                      ? 'Saving Content...'
                      : `Save "${selectedPageKey}" Content`}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
