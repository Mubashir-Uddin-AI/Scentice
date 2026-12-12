import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchShippingInfo } from '@/lib/api';
import { formatPKR } from '@/lib/utils';
import type { ShippingInfoResponse } from '@/types/api';

const DEFAULT_SHIPPING: ShippingInfoResponse = {
  shipping_fee: 200,
  free_shipping_threshold: 5000,
  currency: 'PKR',
};

export function AnnouncementBar() {
  const [shippingInfo, setShippingInfo] =
    useState<ShippingInfoResponse>(DEFAULT_SHIPPING);

  useEffect(() => {
    let active = true;
    fetchShippingInfo()
      .then((info) => {
        if (active && info && Number.isFinite(info.free_shipping_threshold)) {
          setShippingInfo(info);
        }
      })
      .catch(() => {
        // Retain canonical default threshold when backend is unreachable
      });

    return () => {
      active = false;
    };
  }, []);

  const thresholdFormatted = formatPKR(shippingInfo.free_shipping_threshold);

  return (
    <div className="border-b border-white/10 bg-obsidian-bg px-4 py-2 text-obsidian-text">
      <div className="mx-auto flex max-w-container items-center justify-center gap-3 text-center">
        <span
          aria-hidden="true"
          className="hidden text-[9px] text-gold-primary sm:inline"
        >
          ◆
        </span>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-obsidian-text sm:text-[11px]">
          Complimentary Nationwide Delivery on Orders Above{' '}
          <span className="text-gold-primary">{thresholdFormatted}</span>
        </p>
        <span
          aria-hidden="true"
          className="hidden text-[9px] text-gold-primary md:inline"
        >
          ◆
        </span>
        <Link
          to="/quiz"
          className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-obsidian-muted transition-colors hover:text-gold-primary md:inline"
        >
          Find Your Signature
        </Link>
      </div>
    </div>
  );
}
