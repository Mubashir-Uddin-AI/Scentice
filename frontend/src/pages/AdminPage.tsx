import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  FileEdit,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { AdminCmsTab } from '@/components/admin/AdminCmsTab';
import { AdminCollectionsTab } from '@/components/admin/AdminCollectionsTab';
import { AdminCouponsTab } from '@/components/admin/AdminCouponsTab';
import { AdminInventoryTab } from '@/components/admin/AdminInventoryTab';
import { AdminMessagesTab } from '@/components/admin/AdminMessagesTab';
import { AdminOrdersTab } from '@/components/admin/AdminOrdersTab';
import {
  AdminOverviewTab,
  type AdminModuleTab,
} from '@/components/admin/AdminOverviewTab';
import { AdminReviewsTab } from '@/components/admin/AdminReviewsTab';
import { toast } from '@/components/common/ToastViewport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, adminLogin, adminLogout, adminMe } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AdminMeResponse } from '@/types/api';

interface AdminNavItem {
  id: AdminModuleTab;
  label: string;
  description: string;
  icon: LucideIcon;
}

const ADMIN_MODULES: ReadonlyArray<AdminNavItem> = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'KPI telemetry & shortcuts',
    icon: LayoutDashboard,
  },
  {
    id: 'orders',
    label: 'Orders',
    description: 'Decrypted PII & verification',
    icon: ShoppingCart,
  },
  {
    id: 'inventory',
    label: 'Perfumes & Stock',
    description: 'Catalog & bottle stock',
    icon: Package,
  },
  {
    id: 'collections',
    label: 'Collections',
    description: 'Olfactory series & covers',
    icon: Layers,
  },
  {
    id: 'coupons',
    label: 'Coupons',
    description: 'Promo codes & usage limits',
    icon: Tag,
  },
  {
    id: 'reviews',
    label: 'Review Moderation',
    description: 'Customer ratings & cleanup',
    icon: MessageSquare,
  },
  {
    id: 'messages',
    label: 'Messages',
    description: 'Customer contact inquiries',
    icon: Mail,
  },
  {
    id: 'cms',
    label: 'CMS & Pages',
    description: 'Layouts & editorial content',
    icon: FileEdit,
  },
];

function formatExpiryTime(epochSeconds: number | undefined): string | null {
  if (!epochSeconds || !Number.isFinite(epochSeconds)) return null;
  const date = new Date(epochSeconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function AdminPage() {
  // Session state strictly backed by HttpOnly cookie via /api/admin/me
  const [session, setSession] = useState<AdminMeResponse | null>(null);
  const isAuthenticatedRef = useRef(false);
  isAuthenticatedRef.current = Boolean(session);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionCheckError, setSessionCheckError] = useState<string | null>(
    null
  );
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Active module tab
  const [activeTab, setActiveTab] = useState<AdminModuleTab>('overview');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Admin Studio | Scentice Luxury Perfumery';
    window.scrollTo({ top: 0, behavior: 'auto' });
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const verifySession = useCallback(async () => {
    setIsCheckingSession(true);
    setSessionCheckError(null);
    try {
      const me = await adminMe();
      if (me?.authenticated) {
        setSession(me);
        setSessionExpiredMessage(null);
      } else {
        setSession(null);
      }
    } catch (err: unknown) {
      setSession(null);
      if (err instanceof ApiError) {
        if (err.status === 401) {
          // Normal unauthenticated state
          setSessionCheckError(null);
        } else if (err.status === 429) {
          setSessionCheckError(
            err.message ||
              'Rate limit exceeded while verifying session. Please wait a moment and retry.'
          );
        } else {
          setSessionCheckError(err.message);
        }
      } else {
        setSessionCheckError(
          'Unable to connect to the Scentice Admin server.'
        );
      }
    } finally {
      setIsCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  const handleSessionExpired = useCallback(() => {
    if (isAuthenticatedRef.current) {
      isAuthenticatedRef.current = false;
      toast.warning('Your admin session expired. Please sign in again.');
    }
    setSession(null);
    setPassword('');
    setLoginError(null);
    setSessionExpiredMessage(
      'Your session has expired or was signed out. Please authenticate again.'
    );
  }, []);

  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLoginError('Please enter both your operator username and password.');
      setIsRateLimited(false);
      return;
    }

    setLoginError(null);
    setIsRateLimited(false);
    setSessionExpiredMessage(null);
    setIsLoggingIn(true);

    try {
      const loginRes = await adminLogin({
        username: trimmedUser,
        password,
      });

      try {
        const me = await adminMe();
        setSession(me);
      } catch {
        setSession({
          authenticated: true,
          username: loginRes.username || trimmedUser,
          expires_at: Math.floor(Date.now() / 1000) + 7200,
        });
      }

      setPassword('');
      setActiveTab('overview');
      toast.success(`Welcome back, ${loginRes.username || trimmedUser}.`);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setIsRateLimited(true);
          setLoginError(
            err.message ||
              'Too many sign-in attempts. Please wait a minute before trying again.'
          );
        } else if (err.status === 401) {
          setLoginError(
            err.message || 'Invalid operator username or password.'
          );
        } else {
          setLoginError(err.message);
        }
      } else {
        setLoginError(
          'Unable to reach the authentication endpoint. Please try again.'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await adminLogout();
    } catch {
      // Clear local authenticated view regardless of transport errors
    } finally {
      setSession(null);
      setPassword('');
      setSessionExpiredMessage(null);
      setLoginError(null);
      setIsLoggingOut(false);
      toast.info('Signed out of Scentice Admin Studio.');
    }
  };

  // -------------------------------------------------------------------------
  // 1. Session Check Loading State
  // -------------------------------------------------------------------------
  if (isCheckingSession) {
    return (
      <section className="surface-ivory flex min-h-[75vh] items-center justify-center bg-ivory-bg px-5 py-16 text-ivory-ink">
        <div className="w-full max-w-md rounded-2xl border border-ivory-border bg-ivory-elevated p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-ivory-border bg-ivory-surface">
            <Lock
              className="h-4 w-4 animate-pulse text-gold-ink"
              aria-hidden="true"
            />
          </div>
          <p className="eyebrow-label mt-4 text-gold-ink">
            Atelier Operations
          </p>
          <h1 className="mt-1 font-serif text-2xl font-normal text-ivory-ink">
            Verifying Studio Session
          </h1>
          <p className="mt-2 text-xs text-ivory-muted">
            Checking HttpOnly session credentials...
          </p>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------------------
  // 2. Unauthenticated Admin Login Gate (Warm Editorial Ivory)
  // -------------------------------------------------------------------------
  if (!session) {
    return (
      <section className="surface-ivory flex min-h-[75vh] items-center justify-center bg-ivory-bg px-5 py-16 text-ivory-ink md:px-8">
        <div className="w-full max-w-md rounded-2xl border border-ivory-border bg-ivory-elevated p-7 sm:p-10">
          <div className="border-b border-ivory-border pb-5">
            <p className="eyebrow-label flex items-center gap-2 text-gold-ink">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>HttpOnly Session Gate</span>
            </p>
            <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-ivory-ink sm:text-4xl">
              Scentice Admin Studio
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-ivory-muted">
              Sign in with your operator credentials to manage orders,
              inventory, collections, coupons, reviews, and CMS layouts.
            </p>
          </div>

          {sessionCheckError ? (
            <div
              role="alert"
              className="mt-5 flex items-start justify-between gap-3 border border-[#B91C1C]/30 bg-red-50/70 p-3.5 text-xs text-[#B91C1C]"
            >
              <span className="leading-relaxed">{sessionCheckError}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void verifySession()}
                className="h-7 shrink-0 border-[#B91C1C]/40 bg-white px-2.5 text-[10px] text-[#B91C1C]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            </div>
          ) : null}

          {sessionExpiredMessage ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 border border-amber-600/35 bg-amber-50/80 p-3.5 text-xs text-[#B45309]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{sessionExpiredMessage}</span>
            </div>
          ) : null}

          {loginError ? (
            <div
              role="alert"
              className={cn(
                'mt-5 flex items-start gap-2.5 border p-3.5 text-xs',
                isRateLimited
                  ? 'border-amber-600/40 bg-amber-50/90 text-[#B45309]'
                  : 'border-[#B91C1C]/35 bg-red-50/80 text-[#B91C1C]'
              )}
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1">
                {isRateLimited ? (
                  <p className="font-semibold uppercase tracking-[0.14em]">
                    Rate Limit Reached (429)
                  </p>
                ) : null}
                <p>{loginError}</p>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleLoginSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
              >
                Operator Username
              </label>
              <Input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                required
                className="border-ivory-border bg-ivory-bg text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-ink"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                  className="border-ivory-border bg-ivory-bg pr-10 text-ivory-ink placeholder:text-ivory-muted/60 focus-visible:border-gold-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ivory-muted transition-colors hover:text-ivory-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoggingIn}
              className="mt-2 h-12 w-full bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isLoggingIn ? 'Signing In...' : 'Enter Admin Studio'}
              </span>
            </Button>
          </form>

          <p className="mt-6 border-t border-ivory-border pt-4 text-[11px] leading-relaxed text-ivory-muted">
            Authentication uses a signed <span className="font-mono">HttpOnly</span>{' '}
            cookie session. No credentials or tokens are stored in browser
            storage.
          </p>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------------------
  // 3. Authenticated Warm Editorial Ivory Studio Workspace
  // -------------------------------------------------------------------------
  const expiryFormatted = formatExpiryTime(session.expires_at);

  return (
    <div className="surface-ivory min-h-[78vh] bg-ivory-bg text-ivory-ink">
      {/* Studio Top Bar */}
      <div className="border-b border-ivory-border bg-ivory-elevated">
        <div className="mx-auto flex max-w-container flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-8 lg:px-20">
          <div>
            <p className="eyebrow-label text-gold-ink">
              Scentice Operations Console
            </p>
            <h1 className="mt-0.5 font-serif text-2xl font-normal tracking-tight text-ivory-ink sm:text-3xl">
              Admin Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-ivory-border bg-ivory-surface px-3.5 py-1.5 text-xs">
              <span
                className="h-2 w-2 rounded-full bg-[#15803D]"
                aria-hidden="true"
              />
              <span className="font-semibold text-ivory-ink">
                {session.username}
              </span>
              {expiryFormatted ? (
                <span className="hidden font-mono text-[11px] text-ivory-muted sm:inline">
                  &middot; Exp {expiryFormatted}
                </span>
              ) : null}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoggingOut}
              onClick={() => void handleLogout()}
              className="h-9 border-ivory-border bg-ivory-bg text-ivory-ink hover:border-[#B91C1C] hover:text-[#B91C1C]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Main Workspace Container */}
      <div className="mx-auto max-w-container px-5 py-6 md:px-8 lg:px-20 lg:py-10">
        {/* Mobile Horizontal Scrollable Pill Navigation (< lg) */}
        <nav
          aria-label="Admin Modules"
          className="mb-6 -mx-5 flex gap-2 overflow-x-auto border-b border-ivory-border px-5 pb-3 lg:hidden"
        >
          {ADMIN_MODULES.map((mod) => {
            const Icon = mod.icon;
            const isActive = activeTab === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveTab(mod.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors',
                  isActive
                    ? 'border-ivory-ink bg-ivory-ink text-ivory-bg'
                    : 'border-ivory-border bg-ivory-elevated text-ivory-ink hover:border-gold-accent hover:text-gold-ink'
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{mod.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[248px_minmax(0,1fr)]">
          {/* Desktop Left Vertical Module Nav */}
          <aside className="hidden lg:block">
            <nav
              aria-label="Admin Modules"
              className="sticky top-28 overflow-hidden rounded-2xl border border-ivory-border bg-ivory-elevated"
            >
              <div className="border-b border-ivory-border bg-ivory-surface px-4 py-3">
                <p className="eyebrow-label text-ivory-muted">Studio Modules</p>
              </div>
              <div className="divide-y divide-ivory-border">
                {ADMIN_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  const isActive = activeTab === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveTab(mod.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex w-full items-start gap-3 border-l-2 px-4 py-3.5 text-left transition-colors',
                        isActive
                          ? 'border-l-gold-ink bg-ivory-surface text-ivory-ink'
                          : 'border-l-transparent bg-ivory-elevated text-ivory-muted hover:bg-ivory-bg hover:text-ivory-ink'
                      )}
                    >
                      <Icon
                        className={cn(
                          'mt-0.5 h-4 w-4 shrink-0',
                          isActive ? 'text-gold-ink' : 'text-ivory-muted'
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-ivory-ink">
                          {mod.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-ivory-muted">
                          {mod.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </aside>

          {/* Active Module Pane */}
          <div className="min-w-0">
            {activeTab === 'overview' ? (
              <AdminOverviewTab
                onNavigateTab={setActiveTab}
                onSessionExpired={handleSessionExpired}
              />
            ) : null}
            {activeTab === 'orders' ? (
              <AdminOrdersTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'inventory' ? (
              <AdminInventoryTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'collections' ? (
              <AdminCollectionsTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'coupons' ? (
              <AdminCouponsTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'reviews' ? (
              <AdminReviewsTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'messages' ? (
              <AdminMessagesTab onSessionExpired={handleSessionExpired} />
            ) : null}
            {activeTab === 'cms' ? (
              <AdminCmsTab onSessionExpired={handleSessionExpired} />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminPage;
