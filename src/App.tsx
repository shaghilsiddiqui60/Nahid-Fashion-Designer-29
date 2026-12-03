import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { WhatsAppFloating } from './components/WhatsAppFloating';
import { StoreProvider, useStore } from './context/StoreContext';
import { smoothScrollTo, useGlobalSmoothScroll } from './utils/smoothScroll';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { ContactPage } from './pages/ContactPage';
import { ExclusiveOffersPage } from './pages/ExclusiveOffersPage';
import { HomePage } from './pages/HomePage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { PolicyPage } from './pages/PolicyPage';
import { ProductDetailPage } from './pages/ProductDetailPage';

function ScrollToTopAndSEO() {
  const { pathname } = useLocation();
  const { siteConfig } = useStore();

  useEffect(() => {
    smoothScrollTo(0);
  }, [pathname]);

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': siteConfig.seoTitle || 'NAHID FASHION DESIGNER – Bespoke Bridal & Couture Boutique',
      '/collections': 'Collections – NAHID FASHION DESIGNER',
      '/offers': 'Exclusive Offers – NAHID FASHION DESIGNER',
      '/cart': 'Shopping Bag – NAHID FASHION DESIGNER',
      '/checkout': 'Secure Checkout – NAHID FASHION DESIGNER',
      '/track-order': 'Track Order – NAHID FASHION DESIGNER',
      '/account': 'Customer Account – NAHID FASHION DESIGNER',
      '/about': 'About Us – NAHID FASHION DESIGNER',
      '/contact': 'Contact Atelier – NAHID FASHION DESIGNER',
      '/admin': 'Admin Dashboard – NAHID FASHION DESIGNER',
    };
    document.title = titles[pathname] || `${siteConfig.brandName} – Luxury Designer Boutique`;
  }, [pathname, siteConfig]);

  return null;
}

function ToastContainer() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 text-xs font-medium shadow-md border ${
            t.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900'
              : t.type === 'success'
              ? 'bg-[#14294F] border-[#14294F] text-white'
              : 'bg-white border-slate-300 text-[#14294F]'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss message"
            className="shrink-0 opacity-75 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');
  useGlobalSmoothScroll();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#14294F]">
      <ScrollToTopAndSEO />
      <Navbar />
      <ToastContainer />
      <main className="flex-1">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/collections/:slug" element={<CollectionsPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/offers" element={<ExclusiveOffersPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/track-order" element={<OrderTrackingPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
            <Route path="/terms" element={<PolicyPage type="terms" />} />
            <Route path="/shipping-policy" element={<PolicyPage type="shipping" />} />
            <Route path="/return-policy" element={<PolicyPage type="returns" />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </motion.div>
      </main>
      <Footer />
      {!isAdminRoute && <ScrollToTopButton />}
      {!isAdminRoute && <WhatsAppFloating />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
