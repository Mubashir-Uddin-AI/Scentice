import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Tag, Trash2 } from 'lucide-react';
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
import {
  ApiError,
  adminCreateCoupon,
  adminDeleteCoupon,
  adminListCoupons,
} from '@/lib/api';
import { cn, formatOrderDate, formatPKR } from '@/lib/utils';
import type { AdminCouponCreate, AdminCouponResponse } from '@/types/api';

export interface AdminCouponsTabProps {
  onSessionExpired: () => void;
}

interface CouponFormState {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: string;
  min_order_amount: string;
  max_uses: string;
  is_active: boolean;
}

const INITIAL_COUPON_FORM: CouponFormState = {
  code: '',
  discount_type: 'percentage',
  discount_value: '10',
  min_order_amount: '0',
  max_uses: '100',
  is_active: true,
};

function getCouponStatus(coupon: AdminCouponResponse): {
  label: string;
  variant: 'success' | 'warning' | 'destructive' | 'secondary';
} {
  if (coupon.expires_at) {
    const expiryMs = Date.parse(coupon.expires_at);
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) {
      return { label: 'Expired', variant: 'destructive' };
    }
  }
  if (!coupon.is_active) {
    return { label: 'Inactive', variant: 'secondary' };
  }
  if (coupon.current_uses >= coupon.max_uses) {
    return { label: 'Exhausted', variant: 'warning' };
  }
  return { label: 'Active', variant: 'success' };
}

export function AdminCouponsTab({ onSessionExpired }: AdminCouponsTabProps) {
  const toast = useToast();
  const [coupons, setCoupons] = useState<AdminCouponResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formState, setFormState] =
    useState<CouponFormState>(INITIAL_COUPON_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isCreating, setIsCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminCouponResponse | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCoupons = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminListCoupons();
      setCoupons(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onSessionExpired();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Unable to fetch coupons.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const openCreateModal = () => {
    setFormState(INITIAL_COUPON_FORM);
    setFormErrors({});
    setIsCreateOpen(true);
  };

  const handleCreateCoupon = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const code = formState.code.trim().toUpperCase();
    const discountValue = Number(formState.discount_value);
    const minOrderAmount = Number(formState.min_order_amount);
    const maxUses = Number(formState.max_uses);

    if (code.length < 2 || code.length > 50) {
      nextErrors.code = 'Coupon code must be between 2 and 50 characters.';
    } else if (!/^[A-Z0-9_-]+$/.test(code)) {
      nextErrors.code =
        'Use uppercase letters, numbers, hyphens, or underscores only.';
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      nextErrors.discount_value = 'Discount value must be greater than 0.';
    } else if (
      formState.discount_type === 'percentage' &&
      discountValue > 100
    ) {
      nextErrors.discount_value = 'Percentage discount cannot exceed 100%.';
    }

    if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
      nextErrors.min_order_amount = 'Minimum order must be 0 or greater.';
    }

    if (!Number.isInteger(maxUses) || maxUses < 1) {
      nextErrors.max_uses = 'Max uses must be a whole number of at least 1.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    setIsCreating(true);
    const payload: AdminCouponCreate = {
      code,
      discount_type: formState.discount_type,
      discount_value: discountValue,
      min_order_amount: minOrderAmount,
      max_uses: maxUses,
      is_active: formState.is_active,
    };

    try {
      const res = await adminCreateCoupon(payload);
      toast.success(res.message || `Coupon ${code} created.`);
      setIsCreateOpen(false);
      await loadCoupons();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setIsCreateOpen(false);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to create coupon.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminDeleteCoupon(deleteTarget.id);
      setCoupons((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success(`Coupon ${deleteTarget.code} deleted.`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        onSessionExpired();
        return;
      }
      toast.error(
        err instanceof Error ? err.message : 'Unable to delete coupon.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ivory-border pb-5">
        <div>
          <p className="eyebrow-label text-gold-ink">Promotional Campaigns</p>
          <h2 className="mt-1 font-serif text-3xl font-normal tracking-tight text-ivory-ink">
            Coupons Manager
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            Issue percentage or fixed-PKR discount codes with redemption limits
            and minimum spend rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadCoupons()}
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
            <span>Create Coupon</span>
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
        <div className="space-y-3" aria-label="Loading coupons">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse border border-ivory-border bg-ivory-elevated"
            />
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <div className="border border-ivory-border bg-ivory-elevated p-10 text-center">
          <Tag
            className="mx-auto h-7 w-7 text-gold-ink/70"
            aria-hidden="true"
          />
          <p className="mt-3 font-serif text-xl text-ivory-ink">
            No Promotional Coupons Yet
          </p>
          <p className="mt-1 text-xs text-ivory-muted">
            Create a campaign code (e.g. SCENT10 or EID500) to reward patrons
            at checkout.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto border border-ivory-border bg-ivory-elevated lg:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-ivory-border bg-ivory-surface text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Min. Order</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-border">
                {coupons.map((coupon) => {
                  const statusInfo = getCouponStatus(coupon);
                  const usagePct =
                    coupon.max_uses > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (coupon.current_uses / coupon.max_uses) * 100
                          )
                        )
                      : 0;
                  return (
                    <tr key={coupon.id} className="hover:bg-ivory-bg/60">
                      <td className="px-4 py-3.5 font-mono text-sm font-semibold text-ivory-ink">
                        {coupon.code}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-gold-ink">
                        {coupon.discount_type === 'percentage'
                          ? `${coupon.discount_value}% OFF`
                          : `${formatPKR(coupon.discount_value)} OFF`}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-ivory-muted">
                        {coupon.min_order_amount > 0
                          ? formatPKR(coupon.min_order_amount)
                          : 'No Minimum'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="w-32 space-y-1">
                          <div className="flex justify-between font-mono text-[11px] text-ivory-ink">
                            <span>
                              {coupon.current_uses} / {coupon.max_uses}
                            </span>
                            <span className="text-ivory-muted">{usagePct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-ivory-border">
                            <div
                              className="h-full bg-gold-accent"
                              style={{ width: `${usagePct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusInfo.variant}>
                          {statusInfo.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-ivory-muted">
                        {formatOrderDate(coupon.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Delete coupon ${coupon.code}`}
                          onClick={() => setDeleteTarget(coupon)}
                          className="h-8 w-8 border-ivory-border bg-ivory-bg text-[#B91C1C] hover:border-[#B91C1C] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {coupons.map((coupon) => {
              const statusInfo = getCouponStatus(coupon);
              return (
                <article
                  key={coupon.id}
                  className="border border-ivory-border bg-ivory-elevated p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-base font-semibold text-ivory-ink">
                        {coupon.code}
                      </p>
                      <p className="font-mono text-xs font-medium text-gold-ink">
                        {coupon.discount_type === 'percentage'
                          ? `${coupon.discount_value}% OFF`
                          : `${formatPKR(coupon.discount_value)} OFF`}
                      </p>
                    </div>
                    <Badge variant={statusInfo.variant}>
                      {statusInfo.label}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-ivory-border pt-2.5 text-xs">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.14em] text-ivory-muted">
                        Usage
                      </span>
                      <p className="font-mono font-semibold text-ivory-ink">
                        {coupon.current_uses} / {coupon.max_uses}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.14em] text-ivory-muted">
                        Min. Order
                      </span>
                      <p className="font-mono text-ivory-ink">
                        {coupon.min_order_amount > 0
                          ? formatPKR(coupon.min_order_amount)
                          : 'None'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-ivory-border pt-2.5 text-[11px] text-ivory-muted">
                    <span>{formatOrderDate(coupon.created_at)}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteTarget(coupon)}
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

      {/* Create Coupon Dialog */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          if (!open && !isCreating) setIsCreateOpen(false);
        }}
      >
        <DialogContent className="surface-ivory max-w-md border-ivory-border bg-ivory-elevated text-ivory-ink">
          <DialogHeader>
            <DialogTitle>Issue Promo Coupon</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Codes are automatically normalized to uppercase and validated
              against order subtotals server-side.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCoupon} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="coupon-code"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
              >
                Coupon Code <span className="text-[#B91C1C]">*</span>
              </label>
              <Input
                id="coupon-code"
                value={formState.code}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. SCENT15"
                maxLength={50}
                className="border-ivory-border bg-ivory-bg font-mono uppercase text-ivory-ink"
              />
              {formErrors.code ? (
                <p className="mt-1 text-xs text-[#B91C1C]">{formErrors.code}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="coupon-type"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Discount Type
                </label>
                <Select
                  value={formState.discount_type}
                  onValueChange={(val) =>
                    setFormState((prev) => ({
                      ...prev,
                      discount_type: val as 'percentage' | 'fixed',
                    }))
                  }
                >
                  <SelectTrigger
                    id="coupon-type"
                    className="border-ivory-border bg-ivory-bg text-ivory-ink"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="surface-ivory border-ivory-border bg-ivory-elevated text-ivory-ink">
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount (PKR)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label
                  htmlFor="coupon-value"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  {formState.discount_type === 'percentage'
                    ? 'Percent (%)'
                    : 'Amount (PKR)'}{' '}
                  <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="coupon-value"
                  type="number"
                  min={1}
                  step="any"
                  value={formState.discount_value}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      discount_value: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                />
                {formErrors.discount_value ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.discount_value}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="coupon-min-order"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Min Order (PKR)
                </label>
                <Input
                  id="coupon-min-order"
                  type="number"
                  min={0}
                  step="1"
                  value={formState.min_order_amount}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      min_order_amount: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                />
                {formErrors.min_order_amount ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.min_order_amount}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="coupon-max-uses"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory-ink"
                >
                  Max Uses <span className="text-[#B91C1C]">*</span>
                </label>
                <Input
                  id="coupon-max-uses"
                  type="number"
                  min={1}
                  step="1"
                  value={formState.max_uses}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      max_uses: e.target.value,
                    }))
                  }
                  className="border-ivory-border bg-ivory-bg font-mono text-ivory-ink"
                />
                {formErrors.max_uses ? (
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    {formErrors.max_uses}
                  </p>
                ) : null}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 border border-ivory-border bg-ivory-surface px-3.5 py-2.5 text-xs font-medium text-ivory-ink">
              <input
                type="checkbox"
                checked={formState.is_active}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    is_active: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#9A7414]"
              />
              <span>Activate coupon immediately upon creation</span>
            </label>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isCreating}
                onClick={() => setIsCreateOpen(false)}
                className="border-ivory-border bg-ivory-surface text-ivory-ink"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isCreating}
                className="bg-ivory-ink text-ivory-bg hover:bg-[#292524]"
              >
                {isCreating ? 'Creating...' : 'Create Coupon'}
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
            <DialogTitle>Delete Coupon</DialogTitle>
            <DialogDescription className="text-ivory-muted">
              Deleting this coupon immediately prevents any future checkout
              redemptions.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget ? (
            <div className="border border-ivory-border bg-ivory-surface p-3.5 text-xs">
              <p className="font-mono text-sm font-semibold text-ivory-ink">
                {deleteTarget.code}
              </p>
              <p className="mt-1 text-ivory-muted">
                Redemptions: {deleteTarget.current_uses} /{' '}
                {deleteTarget.max_uses}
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
