import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AlertCircle, AlertTriangle, Check, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastInput {
  title?: string;
  message: string;
  type?: ToastType;
  durationMs?: number;
}

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  durationMs: number;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (input: ToastInput | string) => string;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  warning: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

type ToastListener = (items: ToastItem[]) => void;

const DEFAULT_DURATION_MS = 3800;
let toastStore: ToastItem[] = [];
const listeners = new Set<ToastListener>();

function notifyListeners(): void {
  const snapshot = [...toastStore];
  listeners.forEach((listener) => listener(snapshot));
}

function createToastId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function dismissToastById(id: string): void {
  const next = toastStore.filter((item) => item.id !== id);
  if (next.length !== toastStore.length) {
    toastStore = next;
    notifyListeners();
  }
}

export function clearAllToasts(): void {
  if (toastStore.length > 0) {
    toastStore = [];
    notifyListeners();
  }
}

export function pushToast(input: ToastInput | string): string {
  const normalized: ToastInput =
    typeof input === 'string' ? { message: input, type: 'info' } : input;

  const id = createToastId();
  const durationMs = normalized.durationMs ?? DEFAULT_DURATION_MS;
  const item: ToastItem = {
    id,
    title: normalized.title,
    message: normalized.message,
    type: normalized.type ?? 'info',
    durationMs,
  };

  toastStore = [...toastStore.slice(-4), item];
  notifyListeners();

  if (typeof window !== 'undefined' && durationMs > 0) {
    window.setTimeout(() => {
      dismissToastById(id);
    }, durationMs);
  }

  return id;
}

export const toast = {
  show: (input: ToastInput | string) => pushToast(input),
  success: (message: string, title?: string) =>
    pushToast({ message, title, type: 'success' }),
  error: (message: string, title?: string) =>
    pushToast({ message, title, type: 'error', durationMs: 4800 }),
  warning: (message: string, title?: string) =>
    pushToast({ message, title, type: 'warning', durationMs: 4200 }),
  info: (message: string, title?: string) =>
    pushToast({ message, title, type: 'info' }),
  dismiss: (id: string) => dismissToastById(id),
  clear: () => clearAllToasts(),
};

const ToastContext = createContext<ToastContextValue | null>(null);

function useToastStoreSubscription(): ToastItem[] {
  const [items, setItems] = useState<ToastItem[]>(() => toastStore);

  useEffect(() => {
    listeners.add(setItems);
    setItems([...toastStore]);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  return items;
}

export interface ToastProviderProps {
  children: React.ReactNode;
  withViewport?: boolean;
}

export function ToastProvider({
  children,
  withViewport = true,
}: ToastProviderProps) {
  const toasts = useToastStoreSubscription();

  const showToast = useCallback((input: ToastInput | string) => pushToast(input), []);
  const success = useCallback(
    (message: string, title?: string) => pushToast({ message, title, type: 'success' }),
    []
  );
  const error = useCallback(
    (message: string, title?: string) =>
      pushToast({ message, title, type: 'error', durationMs: 4800 }),
    []
  );
  const warning = useCallback(
    (message: string, title?: string) =>
      pushToast({ message, title, type: 'warning', durationMs: 4200 }),
    []
  );
  const info = useCallback(
    (message: string, title?: string) => pushToast({ message, title, type: 'info' }),
    []
  );
  const dismissToast = useCallback((id: string) => dismissToastById(id), []);
  const clearToasts = useCallback(() => clearAllToasts(), []);

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      showToast,
      success,
      error,
      warning,
      info,
      dismissToast,
      clearToasts,
    }),
    [toasts, showToast, success, error, warning, info, dismissToast, clearToasts]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {withViewport ? <ToastViewport /> : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (context) {
    return context;
  }

  // Fallback directly to shared toast store if called outside ToastProvider
  return {
    toasts: toastStore,
    showToast: toast.show,
    success: toast.success,
    error: toast.error,
    warning: toast.warning,
    info: toast.info,
    dismissToast: toast.dismiss,
    clearToasts: toast.clear,
  };
}

const TOAST_ICON_MAP: Record<ToastType, React.ReactNode> = {
  success: <Check className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />,
  error: <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />,
  warning: (
    <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
  ),
  info: <Info className="h-4 w-4 text-gold-primary shrink-0" aria-hidden="true" />,
};

const TOAST_ACCENT_MAP: Record<ToastType, string> = {
  success: 'border-l-2 border-l-emerald-400 border-white/15',
  error: 'border-l-2 border-l-red-400 border-red-500/30',
  warning: 'border-l-2 border-l-amber-400 border-amber-500/30',
  info: 'border-l-2 border-l-gold-primary border-gold-primary/30',
};

export interface ToastViewportProps {
  className?: string;
}

export function ToastViewport({ className }: ToastViewportProps) {
  const toasts = useToastStoreSubscription();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className={cn(
        'fixed top-4 left-4 right-4 sm:left-auto sm:top-auto sm:bottom-5 sm:right-5 z-60 flex sm:w-[calc(100%-2.5rem)] sm:max-w-sm flex-col gap-2.5 pointer-events-none',
        className
      )}
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex items-start gap-3 border bg-obsidian-surface/95 px-4 py-3.5 text-obsidian-text shadow-2xl backdrop-blur-md rounded-none transition-all',
            TOAST_ACCENT_MAP[item.type]
          )}
        >
          <div className="mt-0.5">{TOAST_ICON_MAP[item.type]}</div>
          <div className="min-w-0 flex-1">
            {item.title ? (
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-primary mb-0.5">
                {item.title}
              </p>
            ) : null}
            <p className="text-xs leading-relaxed text-obsidian-text break-words">
              {item.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dismissToastById(item.id)}
            aria-label="Dismiss notification"
            className="text-obsidian-muted hover:text-obsidian-text transition-colors p-0.5 shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
