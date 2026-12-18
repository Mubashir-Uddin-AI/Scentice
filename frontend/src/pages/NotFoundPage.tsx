import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="surface-obsidian flex min-h-[72vh] items-center justify-center bg-obsidian-bg px-5 py-20 text-obsidian-text md:px-8"
    >
      <div className="w-full max-w-xl rounded-2xl border border-gold-primary/25 bg-obsidian-surface p-8 text-center sm:p-12">
        <p className="eyebrow-label text-gold-primary">404 &mdash; Route Not Found</p>
        <h1
          id="not-found-heading"
          className="section-heading mt-3 text-obsidian-text"
        >
          An Uncharted Accord
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-obsidian-muted">
          The page or fragrance note you requested could not be located in our
          archive. Return to the house storefront or explore our complete 50ml
          collection.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold-primary px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-bg transition-colors hover:bg-gold-hover"
          >
            <span>Return to Storefront</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/collections"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-obsidian-text transition-colors hover:border-gold-primary hover:text-gold-primary"
          >
            <Compass className="h-3.5 w-3.5 text-gold-primary" aria-hidden="true" />
            <span>Explore Catalog</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default NotFoundPage;
