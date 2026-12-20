import type {
  AdminCouponCreate,
  AdminCouponCreateResponse,
  AdminCouponResponse,
  AdminDashboardResponse,
  AdminLoginRequest,
  AdminLoginResponse,
  AdminMeResponse,
  AdminMessageResponse,
  AdminOrderResponse,
  AdminPerfumeResponse,
  CmsComponentRegistryItem,
  CollectionAdminCreate,
  CollectionResponse,
  ContactMessageCreate,
  ContactMessageResponse,
  CouponValidateRequest,
  CouponValidateResponse,
  LayoutResponse,
  LayoutUpdateInput,
  LayoutUpdateResponse,
  OrderCreate,
  OrderResponse,
  OrderStatusUpdate,
  OrderVerifyResponse,
  PageContentResponse,
  PageContentUpdate,
  PageKey,
  PerfumeAdminCreate,
  PerfumeQueryParams,
  PerfumeResponse,
  ProductSchemaJsonLd,
  ProvinceCityMap,
  ReviewCreate,
  ReviewResponse,
  ShippingInfoResponse,
} from '@/types/api';

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export interface SafeUrlOptions {
  allowHash?: boolean;
  allowMailto?: boolean;
  allowTel?: boolean;
  fallback?: string;
}

/**
 * Validates URLs before rendering in href or src attributes.
 * Rejects javascript:, data:, vbscript:, protocol-relative //, and malformed URLs.
 */
export function safeUrl(
  rawUrl: string | null | undefined,
  options: SafeUrlOptions = {}
): string | null {
  const {
    allowHash = false,
    allowMailto = false,
    allowTel = false,
    fallback = null,
  } = options;

  if (!rawUrl || typeof rawUrl !== 'string') {
    return fallback;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return fallback;
  }

  // Reject control characters or whitespace-obfuscated schemes
  const stripped = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
  if (
    stripped.startsWith('javascript:') ||
    stripped.startsWith('data:') ||
    stripped.startsWith('vbscript:') ||
    stripped.startsWith('file:')
  ) {
    return fallback;
  }

  if (allowHash && trimmed.startsWith('#') && !trimmed.startsWith('#/javascript:')) {
    return trimmed;
  }

  // Relative same-origin path (disallow protocol-relative //evil.com and /\evil.com)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (allowMailto && parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
    if (allowTel && parsed.protocol === 'tel:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const DEFAULT_TTL = {
  perfumes: 60_000,
  collections: 120_000,
  shippingInfo: 300_000,
  provinces: 600_000,
} as const;

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    inFlightRequests.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
  for (const key of inFlightRequests.keys()) {
    if (key.startsWith(prefix)) {
      inFlightRequests.delete(key);
    }
  }
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail;
    }
    if (Array.isArray(record.detail) && record.detail.length > 0) {
      const first = record.detail[0] as Record<string, unknown>;
      if (first && typeof first.msg === 'string') {
        return first.msg;
      }
    }
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
  }
  if (status === 429) {
    return 'Too many requests. Please wait a moment before trying again.';
  }
  return `Request failed with status ${status}`;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  // Never attach Authorization: Bearer headers; always support HttpOnly cookies via credentials: 'include'
  headers.delete('Authorization');

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload: unknown = isJson
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      extractErrorMessage(payload, response.status),
      payload
    );
  }

  return payload as T;
}

async function cachedGet<T>(cacheKey: string, ttlMs: number): Promise<T> {
  const now = Date.now();
  const cached = responseCache.get(cacheKey) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const pending = inFlightRequests.get(cacheKey) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const requestPromise = apiFetch<T>(cacheKey, { method: 'GET' })
    .then((data) => {
      responseCache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

function buildPerfumesQueryPath(params?: PerfumeQueryParams): string {
  if (!params) return '/api/perfumes';
  const search = new URLSearchParams();
  if (params.scent_group) search.set('scent_group', params.scent_group);
  if (params.intensity) search.set('intensity', params.intensity);
  if (params.collection_id !== undefined) {
    search.set('collection_id', String(params.collection_id));
  }
  if (params.min_price !== undefined) {
    search.set('min_price', String(params.min_price));
  }
  if (params.max_price !== undefined) {
    search.set('max_price', String(params.max_price));
  }
  if (params.sort_by && params.sort_by !== 'rating') {
    search.set('sort_by', params.sort_by);
  }
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.limit !== undefined) search.set('limit', String(params.limit));

  const qs = search.toString();
  return qs ? `/api/perfumes?${qs}` : '/api/perfumes';
}

function normalizeOptionalImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return trimmed.length >= 2 ? trimmed : null;
}

function normalizeOptionalText(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// ---------------------------------------------------------------------------
// Public Catalog, Discovery & Content Endpoints
// ---------------------------------------------------------------------------

export function fetchPerfumes(params?: PerfumeQueryParams): Promise<PerfumeResponse[]> {
  const path = buildPerfumesQueryPath(params);
  return cachedGet<PerfumeResponse[]>(path, DEFAULT_TTL.perfumes);
}

export async function fetchPerfumeById(id: number): Promise<PerfumeResponse | null> {
  const catalog = await fetchPerfumes({ limit: 100 });
  return catalog.find((item) => item.id === id) ?? null;
}

export function searchPerfumes(query: string): Promise<PerfumeResponse[]> {
  const trimmed = query.trim();
  const qs = new URLSearchParams({ q: trimmed }).toString();
  return apiFetch<PerfumeResponse[]>(`/api/perfumes/search?${qs}`, { method: 'GET' });
}

export function fetchRelatedPerfumes(id: number): Promise<PerfumeResponse[]> {
  return apiFetch<PerfumeResponse[]>(`/api/perfumes/${id}/related`, { method: 'GET' });
}

export function fetchPerfumeSchema(id: number): Promise<ProductSchemaJsonLd> {
  return apiFetch<ProductSchemaJsonLd>(`/api/perfumes/${id}/schema`, { method: 'GET' });
}

export function fetchPerfumeReviews(id: number): Promise<ReviewResponse[]> {
  return apiFetch<ReviewResponse[]>(`/api/perfumes/${id}/reviews`, { method: 'GET' });
}

export async function postPerfumeReview(
  id: number,
  data: ReviewCreate
): Promise<ReviewResponse> {
  const review = await apiFetch<ReviewResponse>(`/api/perfumes/${id}/reviews`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
  invalidateApiCache('/api/perfumes');
  return review;
}

export function fetchCollections(): Promise<CollectionResponse[]> {
  return cachedGet<CollectionResponse[]>('/api/collections', DEFAULT_TTL.collections);
}

export function fetchPageContent(pageKey: PageKey | string): Promise<PageContentResponse> {
  return apiFetch<PageContentResponse>(`/api/pages/${encodeURIComponent(pageKey)}`, {
    method: 'GET',
  });
}

export function fetchLayout(route: string): Promise<LayoutResponse> {
  const qs = new URLSearchParams({ route }).toString();
  return apiFetch<LayoutResponse>(`/api/layout?${qs}`, { method: 'GET' });
}

export function fetchCmsComponents(): Promise<CmsComponentRegistryItem[]> {
  return apiFetch<CmsComponentRegistryItem[]>('/api/cms/components', { method: 'GET' });
}

export function validateCoupon(
  data: CouponValidateRequest
): Promise<CouponValidateResponse> {
  return apiFetch<CouponValidateResponse>('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchProvinces(): Promise<ProvinceCityMap> {
  return cachedGet<ProvinceCityMap>('/api/provinces', DEFAULT_TTL.provinces);
}

export function submitContactMessage(
  data: ContactMessageCreate
): Promise<ContactMessageResponse> {
  return apiFetch<ContactMessageResponse>('/api/contact', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ---------------------------------------------------------------------------
// Orders & Shipping Endpoints
// ---------------------------------------------------------------------------

export function fetchShippingInfo(): Promise<ShippingInfoResponse> {
  return cachedGet<ShippingInfoResponse>(
    '/api/shipping-info',
    DEFAULT_TTL.shippingInfo
  );
}

export async function createOrder(payload: OrderCreate): Promise<OrderResponse> {
  const order = await apiFetch<OrderResponse>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateApiCache('/api/perfumes');
  return order;
}

export function verifyOrder(referenceId: string): Promise<OrderVerifyResponse> {
  return apiFetch<OrderVerifyResponse>(
    `/api/orders/verify/${encodeURIComponent(referenceId.trim())}`,
    { method: 'GET' }
  );
}

// ---------------------------------------------------------------------------
// Admin Cookie-Authenticated Endpoints (credentials: 'include' only)
// ---------------------------------------------------------------------------

export function adminLogin(credentials: AdminLoginRequest): Promise<AdminLoginResponse> {
  return apiFetch<AdminLoginResponse>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function adminLogout(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/admin/logout', {
    method: 'POST',
  });
}

export function adminMe(): Promise<AdminMeResponse> {
  return apiFetch<AdminMeResponse>('/api/admin/me', { method: 'GET' });
}

export function adminDashboard(): Promise<AdminDashboardResponse> {
  return apiFetch<AdminDashboardResponse>('/api/admin/dashboard', { method: 'GET' });
}

export function adminListPerfumes(): Promise<AdminPerfumeResponse[]> {
  return apiFetch<AdminPerfumeResponse[]>('/api/admin/perfumes', { method: 'GET' });
}

export async function adminCreatePerfume(
  data: PerfumeAdminCreate
): Promise<AdminPerfumeResponse> {
  const payload: PerfumeAdminCreate = {
    ...data,
    description: normalizeOptionalText(data.description),
    image_url_2: normalizeOptionalImageUrl(data.image_url_2),
    image_url_3: normalizeOptionalImageUrl(data.image_url_3),
  };
  const created = await apiFetch<AdminPerfumeResponse>('/api/admin/perfumes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateApiCache('/api/perfumes');
  return created;
}

export async function adminUpdatePerfume(
  id: number,
  data: PerfumeAdminCreate
): Promise<AdminPerfumeResponse> {
  const payload: PerfumeAdminCreate = {
    ...data,
    description: normalizeOptionalText(data.description),
    image_url_2: normalizeOptionalImageUrl(data.image_url_2),
    image_url_3: normalizeOptionalImageUrl(data.image_url_3),
  };
  const updated = await apiFetch<AdminPerfumeResponse>(`/api/admin/perfumes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateApiCache('/api/perfumes');
  return updated;
}

export async function adminDeletePerfume(id: number): Promise<AdminMessageResponse> {
  const result = await apiFetch<AdminMessageResponse>(`/api/admin/perfumes/${id}`, {
    method: 'DELETE',
  });
  invalidateApiCache('/api/perfumes');
  return result;
}

export function adminListCollections(): Promise<CollectionResponse[]> {
  return apiFetch<CollectionResponse[]>('/api/admin/collections', { method: 'GET' });
}

export async function adminCreateCollection(
  data: CollectionAdminCreate
): Promise<CollectionResponse> {
  const payload: CollectionAdminCreate = {
    ...data,
    image_url: normalizeOptionalImageUrl(data.image_url),
  };
  const created = await apiFetch<CollectionResponse>('/api/admin/collections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateApiCache('/api/collections');
  return created;
}

export async function adminUpdateCollection(
  id: number,
  data: CollectionAdminCreate
): Promise<CollectionResponse> {
  const payload: CollectionAdminCreate = {
    ...data,
    image_url: normalizeOptionalImageUrl(data.image_url),
  };
  const updated = await apiFetch<CollectionResponse>(`/api/admin/collections/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateApiCache('/api/collections');
  return updated;
}

export async function adminDeleteCollection(id: number): Promise<AdminMessageResponse> {
  const result = await apiFetch<AdminMessageResponse>(`/api/admin/collections/${id}`, {
    method: 'DELETE',
  });
  invalidateApiCache('/api/collections');
  return result;
}

export function adminListOrders(
  page = 1,
  limit = 50
): Promise<AdminOrderResponse[]> {
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  }).toString();
  return apiFetch<AdminOrderResponse[]>(`/api/admin/orders?${qs}`, { method: 'GET' });
}

export function adminUpdateOrderStatus(
  id: number,
  data: OrderStatusUpdate
): Promise<AdminMessageResponse> {
  return apiFetch<AdminMessageResponse>(`/api/admin/orders/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function adminDeleteOrder(id: number): Promise<AdminMessageResponse> {
  return apiFetch<AdminMessageResponse>(`/api/admin/orders/${id}`, {
    method: 'DELETE',
  });
}

export function adminListCoupons(): Promise<AdminCouponResponse[]> {
  return apiFetch<AdminCouponResponse[]>('/api/admin/coupons', { method: 'GET' });
}

export function adminCreateCoupon(
  data: AdminCouponCreate
): Promise<AdminCouponCreateResponse> {
  return apiFetch<AdminCouponCreateResponse>('/api/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function adminDeleteCoupon(couponId: number): Promise<AdminMessageResponse> {
  return apiFetch<AdminMessageResponse>(`/api/admin/coupons/${couponId}`, {
    method: 'DELETE',
  });
}

export async function adminDeleteReview(id: number): Promise<AdminMessageResponse> {
  const result = await apiFetch<AdminMessageResponse>(`/api/admin/reviews/${id}`, {
    method: 'DELETE',
  });
  invalidateApiCache('/api/perfumes');
  return result;
}

export function adminUpdatePage(
  pageKey: PageKey | string,
  data: PageContentUpdate
): Promise<PageContentResponse> {
  return apiFetch<PageContentResponse>(
    `/api/admin/pages/${encodeURIComponent(pageKey)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    }
  );
}

export function adminSaveLayout(
  payload: LayoutUpdateInput,
  method: 'POST' | 'PUT' = 'PUT'
): Promise<LayoutUpdateResponse> {
  return apiFetch<LayoutUpdateResponse>('/api/layout', {
    method,
    body: JSON.stringify(payload),
  });
}

export function adminListMessages(): Promise<ContactMessageResponse[]> {
  return apiFetch<ContactMessageResponse[]>('/api/admin/messages', { method: 'GET' });
}

export function adminMarkMessageRead(
  id: number,
  isRead = true
): Promise<ContactMessageResponse> {
  return apiFetch<ContactMessageResponse>(`/api/admin/messages/${id}/read`, {
    method: 'PUT',
    body: JSON.stringify({ is_read: isRead }),
  });
}

export function adminDeleteMessage(id: number): Promise<AdminMessageResponse> {
  return apiFetch<AdminMessageResponse>(`/api/admin/messages/${id}`, {
    method: 'DELETE',
  });
}
