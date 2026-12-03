import { Menu, MessageCircle, Search, Shield, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { BRAND_MEDIA } from '../data/starterCatalog';
import { smoothScrollTo } from '../utils/smoothScroll';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

export function Navbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { cartCount, user, isAdmin, siteConfig } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Collections', to: '/collections' },
    { label: 'New Arrivals', to: '/collections/new-arrivals' },
    { label: 'Exclusive Offers', to: '/offers' },
    { label: 'About Us', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/collections?q=${encodeURIComponent(q)}` : '/collections');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Logo DP + Wordmark */}
        <Link
          to="/"
          onClick={() => {
            setMobileOpen(false);
            if (pathname === '/') smoothScrollTo(0);
          }}
          className="flex items-center gap-2.5 text-[#14294F] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2454D6]"
        >
          <span className="h-10 w-10 rounded-full overflow-hidden border border-[#14294F]/25 bg-black shrink-0">
            <img
              src={BRAND_MEDIA.logoDp}
              alt="Nahid Fashion Designer DP"
              className="h-full w-full object-cover scale-[1.12]"
            />
          </span>
          <span className="font-serif text-base sm:text-lg font-bold tracking-tight">
            NAHID FASHION DESIGNER
          </span>
        </Link>

        {/* Center: Primary Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#14294F]"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => {
                if (pathname === item.to) smoothScrollTo(0);
              }}
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#2454D6] text-[#2454D6] font-semibold'
                    : 'border-transparent hover:border-slate-300 hover:text-[#2454D6]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: Utility Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search boutique catalog"
            className="h-10 w-10 flex items-center justify-center text-[#14294F] hover:text-[#2454D6] transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>

          <Link
            to="/account"
            aria-label={user ? 'Customer Account' : 'Sign In'}
            className="h-10 w-10 flex items-center justify-center text-[#14294F] hover:text-[#2454D6] transition-colors"
          >
            <UserIcon className="w-4 h-4" />
          </Link>

          <Link
            to="/cart"
            aria-label="Shopping Bag"
            className="relative h-10 px-2 flex items-center justify-center gap-1 text-[#14294F] hover:text-[#2454D6] transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="text-xs font-semibold tabular-nums">{cartCount}</span>
          </Link>

          <Link
            to="/admin"
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              pathname.startsWith('/admin')
                ? 'border-[#2454D6] bg-[#F2F6FF] text-[#2454D6]'
                : 'border-slate-300 text-[#14294F] hover:border-[#2454D6] hover:text-[#2454D6]'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-[#2454D6]" />
            {isAdmin ? 'Admin Panel' : 'Admin'}
          </Link>

          <a
            href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 text-[#14294F] hover:border-[#2454D6] hover:text-[#2454D6] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>

          <Link
            to="/collections"
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-[#2454D6] text-white hover:bg-[#1B42B0] transition-colors whitespace-nowrap shrink-0"
          >
            Shop Now
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle mobile menu"
            className="lg:hidden h-10 w-10 flex items-center justify-center text-[#14294F]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      <AnimatePresence initial={false}>
        {searchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-slate-200 bg-[#F2F6FF]"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3"
            >
              <Search className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search bridal lehengas, Banarasi sarees, raw silk sherwanis..."
                autoFocus
                className="flex-1 bg-white border border-slate-300 px-3.5 py-2 text-sm text-[#14294F] focus:outline-none focus:border-[#2454D6]"
              />
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold bg-[#2454D6] text-white hover:bg-[#1B42B0] transition-colors whitespace-nowrap"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="px-3 py-2 text-sm text-slate-600 hover:text-[#14294F]"
              >
                Cancel
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer Menu */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden overflow-hidden border-t border-slate-200 bg-white"
          >
            <div className="px-4 py-4 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => {
                    setMobileOpen(false);
                    if (pathname === item.to) smoothScrollTo(0);
                  }}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[#F2F6FF] text-[#2454D6] font-semibold'
                        : 'text-[#14294F] hover:bg-slate-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/track-order"
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 text-sm font-medium text-[#14294F] hover:bg-slate-50"
              >
                Track Order
              </NavLink>
              <NavLink
                to="/account"
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 text-sm font-medium text-[#14294F] hover:bg-slate-50"
              >
                Customer Account
              </NavLink>
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-[#2454D6] bg-[#F2F6FF]"
              >
                <Shield className="w-4 h-4" />
                Admin Panel
              </NavLink>
              <div className="pt-3 grid grid-cols-2 gap-2">
                <a
                  href={buildGeneralWhatsAppUrl(siteConfig.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border border-slate-300 text-[#14294F]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <Link
                  to="/collections"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center py-2.5 text-xs font-semibold bg-[#2454D6] text-white"
                >
                  Shop Now
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
