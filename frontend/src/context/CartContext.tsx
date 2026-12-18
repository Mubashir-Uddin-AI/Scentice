import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { fetchShippingInfo } from '@/lib/api';
import { toast } from '@/components/common/ToastViewport';
import type { PerfumeResponse, ShippingInfoResponse } from '@/types/api';

export const CART_STORAGE_KEY = 'scentice_cart';
export const MAX_CART_BOTTLES = 10;

const DEFAULT_SHIPPING_INFO: ShippingInfoResponse = {
  shipping_fee: 200,
  free_shipping_threshold: 5000,
  currency: 'PKR',
};

export interface CartItem {
  id: number;
  name: string;
  price: number;
  image: string;
  scent_group: string;
  intensity?: string;
  qty: number;
  stock_quantity?: number;
}

export interface CartProductInput {
  id: number;
  name: string;
  price?: number;
  price_pkr?: number;
  image?: string;
  image_url?: string;
  scent_group: string;
  intensity?: string;
  stock_quantity?: number;
}

export interface AddMultipleEntry {
  product: CartProductInput;
  qty?: number;
}

export interface CartContextValue {
  items: CartItem[];
  totalBottles: number;
  subtotal: number;
  shippingFee: number;
  baseShippingFee: number;
  freeShippingThreshold: number;
  remainingForFreeShipping: number;
  freeShippingProgress: number;
  qualifiesForFreeShipping: boolean;
  total: number;
  currency: string;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  setIsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  addItem: (
    product: CartProductInput,
    qty?: number,
    openDrawerOnAdd?: boolean
  ) => boolean;
  addMultipleItems: (
    entries: Array<CartProductInput | AddMultipleEntry>,
    openDrawerOnAdd?: boolean
  ) => boolean;
  updateQty: (
    perfumeId: number,
    nextQty: number,
    maxStockOverride?: number
  ) => boolean;
  removeItem: (perfumeId: number) => void;
  clearCart: () => void;
  syncCatalogStock: (catalog: PerfumeResponse[]) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function normalizeCartProduct(product: CartProductInput): Omit<CartItem, 'qty'> | null {
  const id = Number(product.id);
  const price = Number(product.price ?? product.price_pkr ?? 0);
  const name = typeof product.name === 'string' ? product.name.trim() : '';
  const image = (product.image ?? product.image_url ?? '').trim();

  if (!Number.isInteger(id) || id <= 0 || !name || !Number.isFinite(price) || price <= 0) {
    return null;
  }

  return {
    id,
    name,
    price,
    image: image || '/static/images/aura_oud.png',
    scent_group: product.scent_group || 'Signature',
    intensity: product.intensity,
    stock_quantity:
      typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
        ? Math.max(0, Math.floor(product.stock_quantity))
        : undefined,
  };
}

function loadCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const sanitized: CartItem[] = [];
    let runningBottles = 0;

    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as Record<string, unknown>;
      const id = Number(candidate.id);
      const qty = Math.floor(Number(candidate.qty));
      const price = Number(candidate.price);
      const name = typeof candidate.name === 'string' ? candidate.name.trim() : '';
      const image = typeof candidate.image === 'string' ? candidate.image.trim() : '';
      const scentGroup =
        typeof candidate.scent_group === 'string'
          ? candidate.scent_group.trim()
          : 'Signature';
      const intensity =
        typeof candidate.intensity === 'string' ? candidate.intensity : undefined;
      const stockQuantity =
        typeof candidate.stock_quantity === 'number' &&
        Number.isFinite(candidate.stock_quantity)
          ? Math.max(0, Math.floor(candidate.stock_quantity))
          : undefined;

      if (
        !Number.isInteger(id) ||
        id <= 0 ||
        !Number.isInteger(qty) ||
        qty <= 0 ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !name
      ) {
        continue;
      }

      const remainingAllowance = MAX_CART_BOTTLES - runningBottles;
      if (remainingAllowance <= 0) break;

      let clampedQty = Math.min(qty, remainingAllowance);
      if (stockQuantity !== undefined) {
        if (stockQuantity <= 0) continue;
        clampedQty = Math.min(clampedQty, stockQuantity);
      }

      if (clampedQty <= 0) continue;

      const existing = sanitized.find((item) => item.id === id);
      if (existing) {
        existing.qty += clampedQty;
      } else {
        sanitized.push({
          id,
          name,
          price,
          image: image || '/static/images/aura_oud.png',
          scent_group: scentGroup,
          intensity,
          qty: clampedQty,
          stock_quantity: stockQuantity,
        });
      }
      runningBottles += clampedQty;
    }

    return sanitized;
  } catch {
    return [];
  }
}

function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Persist ONLY non-sensitive product references and quantities
    const payload = items.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image,
      scent_group: item.scent_group,
      intensity: item.intensity,
      qty: item.qty,
      stock_quantity: item.stock_quantity,
    }));
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

function isAddMultipleEntry(
  entry: CartProductInput | AddMultipleEntry
): entry is AddMultipleEntry {
  return 'product' in entry && typeof entry.product === 'object' && entry.product !== null;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCartFromStorage());
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [shippingInfo, setShippingInfo] =
    useState<ShippingInfoResponse>(DEFAULT_SHIPPING_INFO);

  useEffect(() => {
    saveCartToStorage(items);
  }, [items]);

  useEffect(() => {
    let active = true;
    fetchShippingInfo()
      .then((info) => {
        if (active && info && Number.isFinite(info.free_shipping_threshold)) {
          setShippingInfo(info);
        }
      })
      .catch(() => {
        // Keep canonical defaults if offline/unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addMultipleItems = useCallback(
    (
      entries: Array<CartProductInput | AddMultipleEntry>,
      openDrawerOnAdd = true
    ): boolean => {
      if (entries.length === 0) return false;

      const normalizedEntries: Array<{
        item: Omit<CartItem, 'qty'>;
        qty: number;
      }> = [];

      for (const rawEntry of entries) {
        const productInput = isAddMultipleEntry(rawEntry) ? rawEntry.product : rawEntry;
        const requestedQty = isAddMultipleEntry(rawEntry)
          ? Math.floor(rawEntry.qty ?? 1)
          : 1;

        if (!Number.isInteger(requestedQty) || requestedQty <= 0) {
          toast.error('Invalid bottle quantity selected.');
          return false;
        }

        const normalized = normalizeCartProduct(productInput);
        if (!normalized) {
          toast.error('Unable to add invalid fragrance item to cart.');
          return false;
        }

        normalizedEntries.push({ item: normalized, qty: requestedQty });
      }

      const currentTotalBottles = items.reduce((sum, item) => sum + item.qty, 0);
      const addedTotalBottles = normalizedEntries.reduce((sum, e) => sum + e.qty, 0);

      if (currentTotalBottles + addedTotalBottles > MAX_CART_BOTTLES) {
        toast.error(
          `Maximum ${MAX_CART_BOTTLES} bottles allowed per order. You currently have ${currentTotalBottles} in your cart.`
        );
        return false;
      }

      // Check per-product stock across aggregated quantities (existing + newly added)
      const nextItems = items.map((item) => ({ ...item }));

      for (const { item: incoming, qty } of normalizedEntries) {
        const existingIndex = nextItems.findIndex((i) => i.id === incoming.id);
        const existingQty = existingIndex >= 0 ? nextItems[existingIndex].qty : 0;
        const effectiveStock =
          incoming.stock_quantity ??
          (existingIndex >= 0 ? nextItems[existingIndex].stock_quantity : undefined);

        if (effectiveStock !== undefined) {
          if (effectiveStock <= 0) {
            toast.error(`${incoming.name} is currently out of stock.`);
            return false;
          }
          if (existingQty + qty > effectiveStock) {
            toast.error(
              `Only ${effectiveStock} bottle${effectiveStock === 1 ? '' : 's'} of ${incoming.name} available in stock.`
            );
            return false;
          }
        }

        if (existingIndex >= 0) {
          nextItems[existingIndex] = {
            ...nextItems[existingIndex],
            ...incoming,
            qty: existingQty + qty,
          };
        } else {
          nextItems.push({ ...incoming, qty });
        }
      }

      setItems(nextItems);

      if (normalizedEntries.length === 1) {
        toast.success(`${normalizedEntries[0].item.name} added to your cart.`);
      } else {
        toast.success(`${addedTotalBottles} fragrances added to your cart.`);
      }

      if (openDrawerOnAdd) {
        setIsDrawerOpen(true);
      }
      return true;
    },
    [items]
  );

  const addItem = useCallback(
    (product: CartProductInput, qty = 1, openDrawerOnAdd = true): boolean => {
      return addMultipleItems([{ product, qty }], openDrawerOnAdd);
    },
    [addMultipleItems]
  );

  const updateQty = useCallback(
    (perfumeId: number, nextQty: number, maxStockOverride?: number): boolean => {
      const targetQty = Math.floor(nextQty);
      if (targetQty <= 0) {
        setItems((prev) => prev.filter((item) => item.id !== perfumeId));
        return true;
      }

      const existing = items.find((item) => item.id === perfumeId);
      if (!existing) return false;

      const otherBottles = items.reduce(
        (sum, item) => (item.id === perfumeId ? sum : sum + item.qty),
        0
      );

      if (otherBottles + targetQty > MAX_CART_BOTTLES) {
        toast.error(`Maximum ${MAX_CART_BOTTLES} bottles per order.`);
        return false;
      }

      const stockLimit = maxStockOverride ?? existing.stock_quantity;
      if (stockLimit !== undefined && targetQty > stockLimit) {
        toast.error(
          `Only ${stockLimit} bottle${stockLimit === 1 ? '' : 's'} of ${existing.name} available in stock.`
        );
        return false;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === perfumeId
            ? {
                ...item,
                qty: targetQty,
                stock_quantity: stockLimit ?? item.stock_quantity,
              }
            : item
        )
      );
      return true;
    },
    [items]
  );

  const removeItem = useCallback((perfumeId: number) => {
    setItems((prev) => prev.filter((item) => item.id !== perfumeId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncCatalogStock = useCallback((catalog: PerfumeResponse[]) => {
    if (catalog.length === 0) return;
    const byId = new Map(catalog.map((p) => [p.id, p]));

    setItems((prev) => {
      let changed = false;
      const updated = prev
        .map((item) => {
          const live = byId.get(item.id);
          if (!live) return item;
          const clampedQty =
            live.stock_quantity > 0 ? Math.min(item.qty, live.stock_quantity) : 0;
          if (
            live.price_pkr !== item.price ||
            live.stock_quantity !== item.stock_quantity ||
            live.image_url !== item.image ||
            live.name !== item.name ||
            clampedQty !== item.qty
          ) {
            changed = true;
          }
          if (clampedQty <= 0) return null;
          return {
            ...item,
            name: live.name,
            price: live.price_pkr,
            image: live.image_url,
            scent_group: live.scent_group,
            intensity: live.intensity,
            stock_quantity: live.stock_quantity,
            qty: clampedQty,
          };
        })
        .filter((item): item is CartItem => item !== null);

      return changed ? updated : prev;
    });
  }, []);

  const derived = useMemo(() => {
    const totalBottles = items.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const threshold = shippingInfo.free_shipping_threshold;
    const baseFee = shippingInfo.shipping_fee;
    const qualifiesForFreeShipping = subtotal >= threshold;
    const shippingFee = subtotal === 0 || qualifiesForFreeShipping ? 0 : baseFee;
    const remainingForFreeShipping = Math.max(0, threshold - subtotal);
    const freeShippingProgress =
      threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 100;
    const total = subtotal + shippingFee;

    return {
      totalBottles,
      subtotal,
      shippingFee,
      baseShippingFee: baseFee,
      freeShippingThreshold: threshold,
      remainingForFreeShipping,
      freeShippingProgress,
      qualifiesForFreeShipping,
      total,
      currency: shippingInfo.currency || 'PKR',
    };
  }, [items, shippingInfo]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ...derived,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      setIsDrawerOpen,
      addItem,
      addMultipleItems,
      updateQty,
      removeItem,
      clearCart,
      syncCatalogStock,
    }),
    [
      items,
      derived,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      addItem,
      addMultipleItems,
      updateQty,
      removeItem,
      clearCart,
      syncCatalogStock,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
