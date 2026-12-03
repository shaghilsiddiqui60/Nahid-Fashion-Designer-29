import { ArrowRight, Check, ChevronLeft, ChevronRight, Copy, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import nahidBackdrop from '../assets/images/nahid_couture_backdrop_1796303926520.jpg';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { BRAND_MEDIA } from '../data/starterCatalog';
import { formatDateShort } from '../utils/format';
import { smoothScrollToElement } from '../utils/smoothScroll';

export function HomePage() {
  const navigate = useNavigate();
  const {
    categories,
    products,
    activeOffers,
    siteConfig,
    usingStarterFallback,
    applyCouponCode,
    showToast,
  } = useStore();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [offerSlideIdx, setOfferSlideIdx] = useState(0);

  const activeCategories = categories.filter((c) => c.isActive);
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 6);

  const safeSlideIdx = activeOffers.length > 0 ? offerSlideIdx % activeOffers.length : 0;

  useEffect(() => {
    if (activeOffers.length <= 1) return;
    const timer = window.setTimeout(() => {
      setOfferSlideIdx((prev) => (prev + 1) % activeOffers.length);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [activeOffers.length, safeSlideIdx]);

  const prevBannerOffer =
    activeOffers.length > 1
      ? activeOffers[(safeSlideIdx - 1 + activeOffers.length) % activeOffers.length]
      : null;
  const currentBannerOffer = activeOffers.length > 0 ? activeOffers[safeSlideIdx] : null;
  const nextBannerOffer =
    activeOffers.length > 1 ? activeOffers[(safeSlideIdx + 1) % activeOffers.length] : null;

  const handleCopyAndShop = (offerId: string, couponCode: string) => {
    if (couponCode) {
      navigator.clipboard?.writeText(couponCode).catch(() => {});
      applyCouponCode(couponCode);
      setCopiedId(offerId);
      showToast(`Coupon ${couponCode} copied and applied to your bag.`, 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    }
    navigate('/collections');
  };

  return (
    <div className="bg-white">
      {/* 1. Premium Architectural Boutique Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        {/* Subtle Royal Blue & Ivory Boutique Atelier Background */}
        <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0">
          <img
            src={nahidBackdrop}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-[0.52]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white/86 via-white/58 to-white/30" />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#2454D6] mb-3 sm:mb-4">
              NAHID FASHION DESIGNER · KASBA KANDHALA
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[56px] font-semibold text-[#14294F] leading-[1.1] mb-4 sm:mb-6">
              {siteConfig.heroTitle}
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-slate-700 leading-relaxed max-w-xl mb-7 sm:mb-9">
              {siteConfig.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                to="/collections"
                className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] transition-colors whitespace-nowrap"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/offers"
                className="inline-flex items-center justify-center px-6 sm:px-7 py-3 sm:py-3.5 bg-white/95 border border-[#14294F] text-[#14294F] text-sm font-semibold hover:bg-[#F2F6FF] transition-colors whitespace-nowrap"
              >
                Explore Offers
              </Link>
            </div>
            {usingStarterFallback && (
              <p className="mt-5 text-xs text-slate-600">
                Showing curated sample atelier pieces. Administrators can customize all listings in{' '}
                <Link to="/admin" className="text-[#2454D6] underline underline-offset-2">
                  Admin Dashboard
                </Link>
                .
              </p>
            )}
          </div>
        </div>

        {/* Quick Navigation Strip Below Hero */}
        <div className="relative z-10 bg-[#F2F6FF]/95 backdrop-blur-xs border-t border-slate-200">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-center sm:justify-between gap-4 text-sm font-medium text-[#14294F]">
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => smoothScrollToElement('boutique-section')}
                className="hover:text-[#2454D6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Our Boutique
              </button>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => smoothScrollToElement('collections-section')}
                className="hover:text-[#2454D6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Collections
              </button>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => smoothScrollToElement('featured-section')}
                className="hover:text-[#2454D6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Featured Couture
              </button>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() =>
                  smoothScrollToElement(activeOffers.length > 0 ? 'offers-photo-slider' : 'atelier-section')
                }
                className="hover:text-[#2454D6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Exclusive Offers
              </button>
              <span aria-hidden="true" className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => smoothScrollToElement('atelier-section')}
                className="hover:text-[#2454D6] transition-colors whitespace-nowrap cursor-pointer"
              >
                Craftsmanship
              </button>
            </div>
            <Link
              to="/track-order"
              className="text-xs font-semibold text-[#2454D6] hover:underline underline-offset-4 whitespace-nowrap"
            >
              Track Your Order →
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Dedicated Boutique Storefront Section */}
      <section
        id="boutique-section"
        aria-label="Nahid Fashion Designer Flagship Boutique"
        className="py-12 sm:py-16 bg-white border-b border-slate-200 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-1.5">
                Flagship Storefront · Kasba Kandhala
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#14294F]">
                Nahid Fashion Designer Boutique
              </h2>
            </div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2454D6] hover:text-[#1B42B0] whitespace-nowrap"
            >
              Visit Store &amp; Directions
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="w-full max-w-[1080px] mx-auto aspect-[16/10.2] rounded-2xl overflow-hidden shadow-[0_24px_60px_-16px_rgba(20,41,79,0.24)] bg-[#111318]">
            <img
              src={BRAND_MEDIA.shopPhoto}
              alt="Nahid Fashion Designer Boutique Storefront"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[50%_40.5%]"
            />
          </div>
        </div>
      </section>

      {/* Dedicated Large Photo-Only Auto-Sliding Offers Section Below Hero (5s per photo) */}
      {currentBannerOffer && (
        <section
          id="offers-photo-slider"
          aria-label="Exclusive Boutique Offers Gallery"
          className="py-10 sm:py-12 bg-[#F2F6FF]/60 border-b border-slate-200 scroll-mt-20"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-12 items-center gap-4 lg:gap-6">
              {/* Previous Offer Peek (Desktop) */}
              <div className="hidden md:block md:col-span-3">
                {prevBannerOffer && (
                  <button
                    type="button"
                    onClick={() => navigate('/offers')}
                    aria-label={`Open Exclusive Offers: ${prevBannerOffer.title}`}
                    className="group relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-white border border-slate-200 opacity-60 hover:opacity-90 scale-95 transition-all duration-500 cursor-pointer"
                  >
                    <AnimatePresence initial={false} mode="sync">
                      <motion.div
                        key={prevBannerOffer.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 w-full h-full"
                      >
                        <SmartImage
                          src={prevBannerOffer.bannerImage}
                          alt={prevBannerOffer.title}
                          fallbackTitle={prevBannerOffer.title}
                          className="w-full h-full object-contain"
                        />
                      </motion.div>
                    </AnimatePresence>
                  </button>
                )}
              </div>

              {/* Main Featured Offer Photo (Changes every 5s) */}
              <div className="col-span-12 md:col-span-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate('/offers')}
                  aria-label={`Open Exclusive Offers: ${currentBannerOffer.title}`}
                  className="group relative w-full max-w-[440px] aspect-[4/5] rounded-xl overflow-hidden bg-white border border-slate-200 shadow-md hover:border-[#2454D6] hover:shadow-xl transition-all cursor-pointer"
                >
                  <AnimatePresence initial={false} mode="sync">
                    <motion.div
                      key={currentBannerOffer.id}
                      initial={{ opacity: 0, x: 32 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -32 }}
                      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 w-full h-full"
                    >
                      <SmartImage
                        src={currentBannerOffer.bannerImage}
                        alt={currentBannerOffer.title}
                        fallbackTitle={currentBannerOffer.title}
                        className="w-full h-full object-contain transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </button>
              </div>

              {/* Next Offer Peek (Desktop) */}
              <div className="hidden md:block md:col-span-3">
                {nextBannerOffer && (
                  <button
                    type="button"
                    onClick={() => navigate('/offers')}
                    aria-label={`Open Exclusive Offers: ${nextBannerOffer.title}`}
                    className="group relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-white border border-slate-200 opacity-60 hover:opacity-90 scale-95 transition-all duration-500 cursor-pointer"
                  >
                    <AnimatePresence initial={false} mode="sync">
                      <motion.div
                        key={nextBannerOffer.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 w-full h-full"
                      >
                        <SmartImage
                          src={nextBannerOffer.bannerImage}
                          alt={nextBannerOffer.title}
                          fallbackTitle={nextBannerOffer.title}
                          className="w-full h-full object-contain"
                        />
                      </motion.div>
                    </AnimatePresence>
                  </button>
                )}
              </div>
            </div>

            {activeOffers.length > 1 && (
              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  {activeOffers.map((offer, idx) => (
                    <button
                      key={offer.id}
                      type="button"
                      aria-label={`Slide ${idx + 1}`}
                      onClick={() => setOfferSlideIdx(idx)}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        idx === safeSlideIdx
                          ? 'w-7 bg-[#2454D6]'
                          : 'w-2 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous offers"
                    onClick={() =>
                      setOfferSlideIdx(
                        (prev) => (prev - 1 + activeOffers.length) % activeOffers.length
                      )
                    }
                    className="h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#14294F] hover:border-[#2454D6] hover:text-[#2454D6]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next offers"
                    onClick={() =>
                      setOfferSlideIdx((prev) => (prev + 1) % activeOffers.length)
                    }
                    className="h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#14294F] hover:border-[#2454D6] hover:text-[#2454D6]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Fashion Collections */}
      <motion.section
        id="collections-section"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="py-16 lg:py-20 bg-white scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
                Curated Atelier Categories
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F]">
                Signature Fashion Collections
              </h2>
            </div>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2454D6] hover:text-[#1B42B0] whitespace-nowrap"
            >
              View All Collections
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {activeCategories.map((cat) => (
              <Link
                key={cat.id}
                to={`/collections/${cat.slug}`}
                className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg hover:border-[#2454D6]"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-[#F2F6FF]">
                  <SmartImage
                    src={cat.image}
                    alt={cat.name}
                    fallbackTitle={cat.name}
                    className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="p-4 flex flex-1 flex-col justify-between">
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#14294F] group-hover:text-[#2454D6] transition-colors mb-1">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#2454D6]">
                    Explore Collection
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </motion.section>

      {/* 3. Featured Boutique Catalog */}
      <motion.section
        id="featured-section"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="py-16 lg:py-20 bg-[#F2F6FF] border-y border-slate-200 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
                Boutique Selection
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F]">
                Featured Couture &amp; Tailored Pieces
              </h2>
            </div>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2454D6] hover:text-[#1B42B0] whitespace-nowrap"
            >
              Shop Full Catalog
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {displayProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </motion.section>

      {/* 4. Active Exclusive Offers Showcase */}
      {activeOffers.length > 0 && (
        <motion.section
          id="offers-section"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="py-16 lg:py-20 bg-white border-b border-slate-200 scroll-mt-20"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
                  Seasonal &amp; Bridal Privileges
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F]">
                  Exclusive Atelier Offers
                </h2>
              </div>
              <Link
                to="/offers"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2454D6] hover:text-[#1B42B0] whitespace-nowrap"
              >
                View All Exclusive Offers
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {activeOffers.slice(0, 2).map((offer) => (
                <div
                  key={offer.id}
                  className="grid grid-cols-1 sm:grid-cols-12 border border-slate-200 rounded-xl bg-white overflow-hidden transition-all duration-300 hover:shadow-md"
                >
                  <div
                    onClick={() => navigate('/offers')}
                    className="sm:col-span-5 aspect-[4/5] bg-[#F2F6FF] cursor-pointer"
                  >
                    <SmartImage
                      src={offer.bannerImage}
                      alt={offer.title}
                      fallbackTitle={offer.title}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="sm:col-span-7 p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#2454D6] font-semibold mb-2">
                        <span>{offer.offerType}</span>
                        <span aria-hidden="true">·</span>
                        <span>Valid until {formatDateShort(offer.endDate)}</span>
                      </div>
                      <h3 className="font-serif text-xl font-semibold text-[#14294F] mb-2">
                        {offer.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed mb-4">
                        {offer.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                      {offer.couponCode && (
                        <button
                          type="button"
                          onClick={() => handleCopyAndShop(offer.id, offer.couponCode)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-semibold bg-[#F2F6FF] border border-dashed border-[#2454D6] text-[#14294F]"
                        >
                          {copiedId === offer.id ? (
                            <Check className="w-3.5 h-3.5 text-[#2454D6]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#2454D6]" />
                          )}
                          {offer.couponCode}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyAndShop(offer.id, offer.couponCode)}
                        className="px-4 py-2 text-xs font-semibold bg-[#2454D6] text-white hover:bg-[#1B42B0] transition-colors"
                      >
                        Shop This Offer
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* 5. Atelier Philosophy & Client Reflections */}
      <motion.section
        id="atelier-section"
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="py-16 lg:py-20 bg-white scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Atelier Craftsmanship
              </div>
              <h2 className="font-serif text-3xl font-semibold text-[#14294F] mb-4">
                Tailored Around Precision &amp; Heritage Fabrics
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
                {siteConfig.craftsmanshipNote}
              </p>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#2454D6] hover:text-[#1B42B0]"
              >
                Read Our Boutique Story
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-5">
              {siteConfig.testimonials.map((t) => (
                <div
                  key={t.id}
                  className="p-6 bg-[#F2F6FF] border border-slate-200 rounded-xl flex flex-col justify-between"
                >
                  <p className="text-sm text-[#14294F] leading-relaxed mb-5">
                    “{t.quote}”
                  </p>
                  <div className="pt-4 border-t border-slate-200/80">
                    <p className="text-sm font-semibold text-[#14294F]">{t.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.garment} · {t.city}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
