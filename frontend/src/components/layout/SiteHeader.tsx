import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Search, ShoppingBag } from 'lucide-react';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { SearchModal } from '@/components/layout/SearchModal';
import { useCart } from '@/context/CartContext';
import { cn } from '@/lib/utils';

interface HeaderNavLink {
  label: string;
  to: string;
  matchPath: string;
  hash?: string;
}

const DESKTOP_NAV_LINKS: ReadonlyArray<HeaderNavLink> = [
  { label: 'Collection', to: '/collections', matchPath: '/collections' },
  { label: 'Scent Quiz', to: '/quiz', matchPath: '/quiz' },
  { label: 'Our Story', to: '/#story', matchPath: '/', hash: '#story' },
  {
    label: 'Track Order',
    to: '/#track-order',
    matchPath: '/',
    hash: '#track-order',
  },
  { label: 'Admin', to: '/admin', matchPath: '/admin' },
];

export function SiteHeader() {
  const { totalBottles, openDrawer } = useCart();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleHashLinkClick = (to: string) => {
    if (to.startsWith('/#') && location.pathname === '/') {
      const targetId = to.slice(2);
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-20 border-b border-white/15 bg-obsidian-surface/95 text-obsidian-text backdrop-blur-md">
        <div className="mx-auto grid h-full max-w-container grid-cols-[1fr_auto_1fr] items-center gap-2 px-5 md:px-8 lg:flex lg:justify-between lg:px-20">
          {/* Left: Mobile Hamburger / Desktop Brand Wordmark */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center border border-white/15 bg-obsidian-bg/60 text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary sm:h-10 sm:w-10 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              to="/"
              className="hidden items-center gap-2.5 lg:flex"
              aria-label="Scentice Home"
            >
              <span className="font-serif text-2xl font-normal uppercase tracking-[0.28em] text-obsidian-text transition-colors hover:text-gold-primary">
                SCENTICE
              </span>
            </Link>
          </div>

          {/* Center: Mobile Brand Wordmark / Desktop 5 Centered Uppercase Links */}
          <div className="flex items-center justify-center lg:flex-1">
            <Link
              to="/"
              className="lg:hidden"
              aria-label="Scentice Home"
            >
              <span className="font-serif text-lg font-normal uppercase tracking-[0.2em] text-obsidian-text sm:text-xl sm:tracking-[0.24em]">
                SCENTICE
              </span>
            </Link>

            <nav
              aria-label="Primary Navigation"
              className="hidden items-center justify-center gap-7 xl:gap-9 lg:flex"
            >
              {DESKTOP_NAV_LINKS.map((item) => {
                const isActive = item.hash
                  ? location.pathname === '/' && location.hash === item.hash
                  : location.pathname === item.matchPath;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => handleHashLinkClick(item.to)}
                    className={cn(
                      'nav-label relative whitespace-nowrap py-2 transition-colors duration-200',
                      isActive
                        ? 'text-gold-primary'
                        : 'text-obsidian-text/90 hover:text-gold-primary'
                    )}
                  >
                    {item.label}
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[1px] bg-gold-primary"
                      />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Search Trigger + Bag Trigger with Live Cart Count */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search fragrances"
              className="inline-flex h-9 items-center justify-center gap-2 border border-white/15 bg-obsidian-bg/60 px-2.5 text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary sm:h-10 sm:px-3"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] xl:inline">
                Search
              </span>
            </button>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open shopping bag (${totalBottles} items)`}
              className="relative inline-flex h-9 items-center justify-center gap-1.5 border border-gold-primary/40 bg-obsidian-bg/80 px-2.5 text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary sm:h-10 sm:gap-2 sm:px-3"
            >
              <ShoppingBag className="h-4 w-4 text-gold-primary" aria-hidden="true" />
              <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] sm:inline">
                Bag
              </span>
              <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-pill bg-gold-primary px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-obsidian-bg">
                {totalBottles}
              </span>
            </button>
          </div>
        </div>
      </header>

      <MobileDrawer
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        onNavigate={handleHashLinkClick}
      />

      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
