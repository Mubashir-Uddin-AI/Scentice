import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { ToastProvider, ToastViewport } from '@/components/common/ToastViewport';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { CartProvider } from '@/context/CartContext';
import { AboutPage } from '@/pages/AboutPage';
import { AdminPage } from '@/pages/AdminPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { CollectionsPage } from '@/pages/CollectionsPage';
import { ContactPage } from '@/pages/ContactPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PoliciesPage } from '@/pages/PoliciesPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { QuizPage } from '@/pages/QuizPage';
import { TrackOrderPage } from '@/pages/TrackOrderPage';

const rawAdminPath = (import.meta.env.VITE_ADMIN_PATH || '/scentice-ops-7x9k').trim();
const ADMIN_PATH = rawAdminPath.startsWith('/') ? rawAdminPath : `/${rawAdminPath}`;

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const tryScroll = () => {
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };

      if (!tryScroll()) {
        const frameId = window.requestAnimationFrame(() => {
          if (!tryScroll()) {
            window.setTimeout(tryScroll, 150);
          }
        });
        return () => window.cancelAnimationFrame(frameId);
      }
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-obsidian-bg text-obsidian-text">
      <ScrollManager />
      <AnnouncementBar />
      <SiteHeader />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/product" element={<ProductDetailPage />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path={ADMIN_PATH} element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <SiteFooter />
      <CartDrawer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider withViewport={false}>
        <CartProvider>
          <AppShell />
          <ToastViewport />
        </CartProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
