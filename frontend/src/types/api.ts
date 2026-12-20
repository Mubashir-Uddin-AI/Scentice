export type ScentGroup = 'Woody' | 'Floral' | 'Spicy' | 'Citrus';

export type PerfumeSortBy = 'price_asc' | 'price_desc' | 'name' | 'newest' | 'rating';

export type PaymentMethod = 'COD' | 'WHATSAPP_ONLINE';

export type OrderStatus =
  | 'Pending_Verify'
  | 'Verified'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PageKey = 'about' | 'contact' | 'policies';

export type CmsComponentName =
  | 'HERO'
  | 'GRID'
  | 'BANNER'
  | 'QUIZ'
  | 'STORY'
  | 'CONTACT'
  | 'POLICIES'
  | 'TRACK_ORDER';

export interface PerfumeResponse {
  id: number;
  name: string;
  scent_group: string;
  intensity: string;
  price_pkr: number;
  description?: string | null;
  top_note: string;
  heart_note: string;
  base_note: string;
  image_url: string;
  image_url_2: string | null;
  image_url_3: string | null;
  longevity_rating: number;
  sillage_rating: number;
  in_stock: boolean;
  collection_id: number | null;
  average_rating?: number | null;
  reviews_count?: number | null;
}

export interface AdminPerfumeResponse extends PerfumeResponse {
  stock_quantity: number;
}

export interface PerfumeQueryParams {
  scent_group?: string;
  intensity?: string;
  collection_id?: number;
  min_price?: number;
  max_price?: number;
  sort_by?: PerfumeSortBy | string;
  page?: number;
  limit?: number;
}

export interface CollectionResponse {
  id: number;
  name: string;
  description: string;
  image_url: string | null;
}

export interface ReviewResponse {
  id: number;
  perfume_id: number;
  customer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ReviewCreate {
  customer_name: string;
  rating: number;
  comment: string;
}

export interface PageContentResponse {
  page_key: string;
  title: string;
  content_json: string;
}

export interface AboutPageContent {
  story_title: string;
  paragraphs: string[];
  stats: Array<{ number: string; label: string }>;
  founder_message: string;
}

export interface ContactPageContent {
  phone: string;
  whatsapp: string;
  instagram: string;
  email: string;
  address: string;
  timings: string;
}

export type ContactReason =
  | 'Order Inquiry'
  | 'Bulk / Gift Order'
  | 'Fragrance Recommendation'
  | 'Return / Exchange'
  | 'Other';

export interface ContactMessageCreate {
  name: string;
  contact_info: string;
  reason: ContactReason | string;
  message: string;
}

export interface ContactMessageResponse {
  id: number;
  name: string;
  contact_info: string;
  reason: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface PolicySection {
  title: string;
  content: string;
}

export interface PoliciesPageContent {
  shipping: PolicySection;
  returns: PolicySection;
  privacy: PolicySection;
}

export interface OrderItemCreate {
  perfume_id: number;
  qty: number;
}

export interface OrderCreate {
  customer_name: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  payment_method: PaymentMethod;
  payment_txid?: string | null;
  discount_code?: string | null;
  items: OrderItemCreate[];
}

export interface OrderItemResponse {
  perfume_id: number;
  perfume_name: string;
  qty: number;
  unit_price: number;
}

export interface OrderResponse {
  order_ref: string;
  customer_name: string;
  total_payable: number;
  discount_amount: number;
  payment_method: string;
  status: OrderStatus | string;
  items_count: number;
  message: string;
}

export interface OrderVerifyResponse {
  order_ref: string;
  status: OrderStatus | string;
  payment_method: string;
  total_payable: number;
  created_at: string;
  items_count: number;
}

export interface ShippingInfoResponse {
  shipping_fee: number;
  free_shipping_threshold: number;
  currency: string;
}

export type ProvinceCityMap = Record<string, string[]>;

export interface CouponValidateRequest {
  code: string;
  subtotal: number;
}

export interface CouponValidateResponse {
  valid: boolean;
  code: string;
  discount_type?: 'percentage' | 'fixed' | string | null;
  discount_value?: number | null;
  discount_amount?: number | null;
  message: string;
}

export interface ProductSchemaJsonLd {
  '@context': string;
  '@type': string;
  name: string;
  description: string;
  brand: {
    '@type': string;
    name: string;
  };
  category: string;
  image: string;
  offers: {
    '@type': string;
    priceCurrency: string;
    price: number;
    availability: string;
    seller: {
      '@type': string;
      name: string;
    };
  };
  aggregateRating?: {
    '@type': string;
    ratingValue: number;
    reviewCount: number;
    bestRating: number;
    worstRating: number;
  };
}

export interface CmsPageMeta {
  route: string;
  title: string;
  seo_description?: string | null;
  seo_keywords?: string | null;
}

export interface CmsComponentInstance {
  id: number;
  name: CmsComponentName | string;
  sort_order: number;
  content: Record<string, unknown>;
}

export interface NavigationLinkItem {
  id: number;
  label: string;
  url: string;
  parent_id: number | null;
  menu_type: string;
  sort_order: number;
  children: NavigationLinkItem[];
}

export interface LayoutResponse {
  page: CmsPageMeta;
  components: CmsComponentInstance[];
  navigation: NavigationLinkItem[];
  navigation_grouped: Record<string, NavigationLinkItem[]>;
  design_tokens: Record<string, string>;
}

export interface CmsComponentRegistryItem {
  name: string;
  description: string | null;
  schema: Record<string, unknown>;
  schema_json: Record<string, unknown>;
}

export interface LayoutUpdateInput {
  route: string;
  page: {
    title: string;
    seo_description?: string | null;
    seo_keywords?: string | null;
    is_published?: boolean;
  };
  components: Array<{
    name: string;
    sort_order: number;
    content: Record<string, unknown>;
    is_active?: boolean;
  }>;
}

export interface LayoutUpdateResponse {
  status: string;
  message: string;
  route: string;
}

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminLoginResponse {
  message: string;
  username: string;
}

export interface AdminMeResponse {
  authenticated: boolean;
  username: string;
  expires_at: number;
}

export interface AdminDashboardResponse {
  perfumes_count: number;
  collections_count: number;
  orders_count: number;
  pending_verifications: number;
  total_sales_pkr: number;
}

export interface PerfumeAdminCreate {
  name: string;
  scent_group: string;
  intensity: string;
  price_pkr: number;
  description?: string | null;
  top_note: string;
  heart_note: string;
  base_note: string;
  image_url: string;
  image_url_2?: string | null;
  image_url_3?: string | null;
  longevity_rating: number;
  sillage_rating: number;
  collection_id?: number | null;
  stock_quantity: number;
}

export interface CollectionAdminCreate {
  name: string;
  description: string;
  image_url?: string | null;
}

export interface PageContentUpdate {
  title: string;
  content_json: string;
}

export interface OrderStatusUpdate {
  status: OrderStatus;
}

export interface AdminOrderResponse {
  id: number;
  order_ref: string;
  customer_name: string;
  phone: string;
  province: string;
  city: string;
  address: string;
  payment_method: string;
  payment_txid: string | null;
  total_payable: number;
  status: OrderStatus | string;
  created_at: string;
  items: OrderItemResponse[];
}

export interface AdminCouponResponse {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed' | string;
  discount_value: number;
  min_order_amount: number;
  max_uses: number;
  current_uses: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string | null;
}

export interface AdminCouponCreate {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  max_uses: number;
  is_active: boolean;
}

export interface AdminCouponCreateResponse {
  message: string;
  id: number;
}

export interface AdminMessageResponse {
  message: string;
}
