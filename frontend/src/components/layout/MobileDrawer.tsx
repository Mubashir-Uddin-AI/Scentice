import { Link } from 'react-router-dom';
import { ArrowUpRight, MessageCircle, Phone, ShoppingBag } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { PAYMENT_CONFIG } from '@/config/payment';
import { useCart } from '@/context/CartContext';
import { safeUrl } from '@/lib/api';

export interface MobileNavItem {
  label: string;
  to: string;
  subtitle?: string;
}

const MOBILE_NAV_LINKS: ReadonlyArray<MobileNavItem> = [
  { label: 'Storefront', to: '/', subtitle: 'Signature House Showcase' },
  { label: 'Collection', to: '/collections', subtitle: 'Full Olfactory Catalog' },
  { label: 'Scent Quiz', to: '/quiz', subtitle: '4-Step Personal Ritual' },
  { label: 'Our Story', to: '/#story', subtitle: 'Heritage & Craftsmanship' },
  { label: 'Track Order', to: '/#track-order', subtitle: 'Live Dispatch Status' },
  { label: 'About House', to: '/about', subtitle: 'House Manifesto' },
  { label: 'Contact', to: '/contact', subtitle: 'Lahore Showroom & Support' },
  { label: 'Admin Studio', to: '/admin', subtitle: 'House Operations' },
];

export interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate?: (to: string) => void;
}

export function MobileDrawer({
  open,
  onOpenChange,
  onNavigate,
}: MobileDrawerProps) {
  const { totalBottles, openDrawer: openCartDrawer } = useCart();

  const whatsappDigits = PAYMENT_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '');
  const whatsappHref =
    safeUrl(`https://wa.me/${whatsappDigits}`, { fallback: '#' }) || '#';
  const telHref =
    safeUrl(`tel:${PAYMENT_CONFIG.supportPhone.replace(/\s+/g, '')}`, {
      allowTel: true,
      fallback: '#',
    }) || '#';

  const handleLinkClick = (to: string) => {
    onOpenChange(false);
    onNavigate?.(to);
  };

  const handleOpenBag = () => {
    onOpenChange(false);
    openCartDrawer();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="flex w-[88vw] max-w-sm flex-col justify-between border-r border-gold-primary/25 bg-obsidian-surface/95 p-0 text-obsidian-text backdrop-blur-xl"
      >
        <div className="flex flex-1 flex-col overflow-y-auto">
          <SheetHeader className="border-b border-white/10 px-6 pb-5 pt-6 text-left">
            <p className="eyebrow-label text-gold-primary">Maison de Parfum</p>
            <SheetTitle className="font-serif text-3xl font-normal tracking-[0.22em] text-obsidian-text">
              SCENTICE
            </SheetTitle>
            <SheetDescription className="text-xs text-obsidian-muted">
              Architectural Pakistani fragrances in 50ml Extrait &amp; EDP.
            </SheetDescription>
          </SheetHeader>

          <nav aria-label="Mobile Navigation" className="flex-1 px-6 py-4">
            <ul className="divide-y divide-white/10">
              {MOBILE_NAV_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={() => handleLinkClick(item.to)}
                    className="group flex items-center justify-between py-3.5 transition-colors hover:text-gold-primary"
                  >
                    <div>
                      <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-obsidian-text transition-colors group-hover:text-gold-primary">
                        {item.label}
                      </span>
                      {item.subtitle ? (
                        <span className="mt-0.5 block text-[11px] text-obsidian-muted">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 text-obsidian-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="border-t border-white/10 bg-obsidian-bg/80 p-6">
          <button
            type="button"
            onClick={handleOpenBag}
            className="mb-4 flex w-full items-center justify-between border border-gold-primary/40 bg-obsidian-card px-4 py-3 text-left transition-colors hover:border-gold-primary"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text">
              <ShoppingBag className="h-4 w-4 text-gold-primary" aria-hidden="true" />
              <span>Your Bag</span>
            </span>
            <span className="font-mono text-xs text-gold-primary">
              {totalBottles} {totalBottles === 1 ? 'Bottle' : 'Bottles'}
            </span>
          </button>

          <p className="eyebrow-label mb-2.5 text-obsidian-muted">
            Client Concierge
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 border border-white/15 bg-obsidian-card px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
            >
              <MessageCircle className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <a
              href={telHref}
              className="flex items-center justify-center gap-2 border border-white/15 bg-obsidian-card px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
            >
              <Phone className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
              <span>Call</span>
            </a>
          </div>
          <p className="mt-2.5 text-center font-mono text-[11px] text-obsidian-muted">
            {PAYMENT_CONFIG.supportPhone}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
