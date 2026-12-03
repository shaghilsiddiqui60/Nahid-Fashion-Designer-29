import { ArrowRight, Check, Clock, Copy, Tag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { OFFER_IMAGES } from '../data/starterCatalog';
import type { OfferType } from '../types/store';
import { formatDateShort, formatINR } from '../utils/format';

function CountdownDisplay({ endDate }: { endDate: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const target = Date.parse(endDate);
  if (Number.isNaN(target) || target <= now) {
    return <span className="text-xs font-semibold text-red-700">Offer Expired</span>;
  }

  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  return (
    <div className="grid grid-cols-4 gap-2 tabular-nums">
      {[
        { label: 'Days', val: days },
        { label: 'Hrs', val: hours },
        { label: 'Min', val: mins },
        { label: 'Sec', val: secs },
      ].map((u) => (
        <div key={u.label} className="bg-[#F2F6FF] border border-slate-200 px-2.5 py-2 text-center">
          <span className="block text-base font-bold text-[#14294F]">
            {String(u.val).padStart(2, '0')}
          </span>
          <span className="block text-[10px] uppercase tracking-wider text-slate-500">
            {u.label}
          </span>
        </div>
      ))}
    </div>
  );
}

const OFFER_CATEGORIES: Array<'All' | OfferType> = [
  'All',
  'Todays Special',
  'Limited Time',
  'Festival Sale',
  'Bridal Offer',
  'Flat Discount',
  'Buy One Get One',
  'Combo Offer',
  'Clearance',
  'Seasonal',
];

export function ExclusiveOffersPage() {
  const navigate = useNavigate();
  const { activeOffers, applyCouponCode, showToast } = useStore();
  const [selectedType, setSelectedType] = useState<'All' | OfferType>('All');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const visibleOffers = useMemo(() => {
    if (selectedType === 'All') return activeOffers;
    return activeOffers.filter((o) => o.offerType === selectedType);
  }, [activeOffers, selectedType]);

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    showToast(`Copied coupon code ${code}`, 'success');
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleShopOffer = (couponCode: string) => {
    if (couponCode) {
      applyCouponCode(couponCode);
    }
    navigate('/collections');
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Editorial Hero Banner */}
      <section className="relative bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#2454D6] mb-3">
              NAHID FASHION DESIGNER · EXCLUSIVE OFFERS
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#14294F] leading-tight mb-4">
              Seasonal Privileges &amp; Couture Offers
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-6 max-w-xl">
              Discover curated limited-time offers across Bridal Lehengas, Banarasi Sarees, Raw Silk Sherwanis, and festive couture ensembles. Apply any active coupon code directly at checkout.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#14294F]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#2454D6]" />
                Live Offer Countdowns
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#2454D6]" />
                Verified Boutique Coupons
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/4] sm:aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-200 bg-white">
              <SmartImage
                src={activeOffers[0]?.bannerImage || OFFER_IMAGES.buy2Get1Free}
                alt="Nahid Fashion Designer Exclusive Offer Poster"
                fallbackTitle="EXCLUSIVE OFFERS"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="border-b border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-2 overflow-x-auto">
          {OFFER_CATEGORIES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                selectedType === type
                  ? 'bg-[#2454D6] text-white border-[#2454D6]'
                  : 'bg-white text-[#14294F] border-slate-200 hover:border-[#2454D6]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </section>

      {/* Offers Showcase */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        {visibleOffers.length === 0 ? (
          <div className="bg-[#F2F6FF] border border-slate-200 p-12 text-center">
            <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
              No active offers in this category right now
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Explore all collections or view other seasonal privileges.
            </p>
            <button
              type="button"
              onClick={() => setSelectedType('All')}
              className="px-6 py-2.5 bg-[#2454D6] text-white text-sm font-semibold"
            >
              View All Active Offers
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {visibleOffers.map((offer) => (
              <article
                key={offer.id}
                className="border border-slate-200 rounded-xl bg-white flex flex-col overflow-hidden"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-[#F2F6FF]">
                  <SmartImage
                    src={offer.bannerImage}
                    alt={offer.title}
                    fallbackTitle={offer.title}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="p-6 sm:p-7 flex flex-1 flex-col justify-between space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                      <span className="font-semibold uppercase tracking-wider text-[#2454D6]">
                        {offer.offerType}
                      </span>
                      <span className="text-slate-500">
                        {formatDateShort(offer.startDate)} – {formatDateShort(offer.endDate)}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-4 mb-3">
                      <h2 className="font-serif text-2xl font-semibold text-[#14294F]">
                        {offer.title}
                      </h2>
                      <span className="shrink-0 text-sm font-bold text-[#2454D6] tabular-nums">
                        {offer.discountType === 'percentage'
                          ? `${offer.discountValue}% OFF`
                          : `${formatINR(offer.discountValue)} OFF`}
                      </span>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {offer.description}
                    </p>

                    <p className="text-xs text-slate-500 tabular-nums">
                      {offer.minOrderAmount > 0
                        ? `Minimum order: ${formatINR(offer.minOrderAmount)}`
                        : 'No minimum order threshold'}
                      {offer.usageLimit > 0 && ` · ${Math.max(0, offer.usageLimit - offer.usedCount)} redemptions remaining`}
                    </p>
                  </div>

                  {/* Countdown */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Offer Ends In
                    </p>
                    <CountdownDisplay endDate={offer.endDate} />
                  </div>

                  {/* Coupon + Shop CTA */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {offer.couponCode ? (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(offer.couponCode)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F2F6FF] border border-dashed border-[#2454D6] text-xs font-mono font-bold text-[#14294F] hover:bg-blue-50 transition-colors"
                      >
                        {copiedCode === offer.couponCode ? (
                          <Check className="w-3.5 h-3.5 text-[#2454D6]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#2454D6]" />
                        )}
                        Code: {offer.couponCode}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Automatic boutique privilege
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleShopOffer(offer.couponCode)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0] transition-colors"
                    >
                      Shop This Offer
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
