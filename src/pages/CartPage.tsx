import { ArrowRight, MessageCircle, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';
import { buildCartWhatsAppUrl } from '../utils/whatsapp';

export function CartPage() {
  const navigate = useNavigate();
  const {
    cart,
    appliedOffer,
    activeOffers,
    siteConfig,
    updateCartQty,
    updateCartVariant,
    removeFromCart,
    applyCouponCode,
    removeCoupon,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  let discount = 0;
  if (appliedOffer && subtotal >= appliedOffer.minOrderAmount) {
    discount =
      appliedOffer.discountType === 'percentage'
        ? Math.round((subtotal * appliedOffer.discountValue) / 100)
        : Math.round(appliedOffer.discountValue);
    discount = Math.min(discount, subtotal);
  }

  const netAfterDiscount = Math.max(0, subtotal - discount);
  const deliveryFee =
    cart.length === 0
      ? 0
      : netAfterDiscount >= siteConfig.freeDeliveryThreshold
      ? 0
      : siteConfig.deliveryFee;
  const totalPayable = netAfterDiscount + deliveryFee;

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyCouponCode(couponInput);
    if (!res.ok) {
      showToast(res.message, 'error');
    } else {
      setCouponInput('');
    }
  };

  if (cart.length === 0) {
    return (
      <div className="bg-white min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full text-center border border-slate-200 bg-[#F2F6FF] p-10">
          <ShoppingBag className="w-8 h-8 text-[#2454D6] mx-auto mb-4" strokeWidth={1.5} />
          <h1 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
            Your Shopping Bag is Empty
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Explore bridal lehengas, Banarasi sarees, raw silk sherwanis, and seasonal offers to begin.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/collections"
              className="px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
            >
              Browse Collections
            </Link>
            <Link
              to="/offers"
              className="px-6 py-3 border border-[#14294F] text-[#14294F] text-sm font-semibold hover:bg-white"
            >
              View Offers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-1">
            NAHID FASHION DESIGNER
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F]">
            Shopping Bag
          </h1>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div
              key={`${item.productId}-${item.size}-${item.color}`}
              className="border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row gap-5 bg-white"
            >
              <Link
                to={`/product/${item.slug}`}
                className="w-full sm:w-32 aspect-[4/3] shrink-0 overflow-hidden bg-[#F2F6FF] border border-slate-100"
              >
                <SmartImage
                  src={item.image}
                  alt={item.name}
                  fallbackTitle={item.name}
                  className="w-full h-full object-cover"
                />
              </Link>

              <div className="flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/product/${item.slug}`}
                      className="font-serif text-lg font-semibold text-[#14294F] hover:text-[#2454D6]"
                    >
                      {item.name}
                    </Link>
                    <p className="text-sm font-semibold text-[#14294F] tabular-nums mt-1">
                      {formatINR(item.unitPrice)} each
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId, item.size, item.color)}
                    aria-label={`Remove ${item.name}`}
                    className="text-slate-400 hover:text-red-600 p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Variant & Qty Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Change size"
                      value={item.size}
                      onChange={(e) =>
                        updateCartVariant(
                          item.productId,
                          item.size,
                          item.color,
                          e.target.value,
                          item.color
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 bg-white text-[#14294F]"
                    >
                      {(item.availableSizes.length > 0 ? item.availableSizes : [item.size]).map(
                        (s) => (
                          <option key={s} value={s}>
                            Size: {s}
                          </option>
                        )
                      )}
                    </select>

                    <select
                      aria-label="Change color"
                      value={item.color}
                      onChange={(e) =>
                        updateCartVariant(
                          item.productId,
                          item.size,
                          item.color,
                          item.size,
                          e.target.value
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 bg-white text-[#14294F]"
                    >
                      {(item.availableColors.length > 0 ? item.availableColors : [item.color]).map(
                        (c) => (
                          <option key={c} value={c}>
                            Color: {c}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="inline-flex items-center border border-slate-300">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.productId, item.size, item.color, item.quantity - 1)
                        }
                        aria-label="Decrease quantity"
                        className="h-8 w-8 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.productId, item.size, item.color, item.quantity + 1)
                        }
                        aria-label="Increase quantity"
                        className="h-8 w-8 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-sm font-bold text-[#14294F] tabular-nums min-w-[80px] text-right">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right: Summary & Coupon */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="border border-slate-200 p-6 bg-[#F2F6FF] space-y-5">
            <h2 className="font-serif text-xl font-semibold text-[#14294F]">Order Summary</h2>

            {/* Coupon Box */}
            <form onSubmit={handleCouponSubmit} className="space-y-2">
              <label className="block text-xs font-semibold text-[#14294F]">
                Apply Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="e.g. NAHID15"
                  className="flex-1 px-3 py-2 text-xs font-mono uppercase border border-slate-300 bg-white focus:outline-none focus:border-[#2454D6]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#14294F] text-white text-xs font-semibold hover:bg-[#2454D6] transition-colors"
                >
                  Apply
                </button>
              </div>
              {appliedOffer && (
                <div className="flex items-center justify-between bg-white border border-[#2454D6]/40 px-3 py-2 text-xs">
                  <span className="font-mono font-semibold text-[#2454D6] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" />
                    {appliedOffer.couponCode} applied
                  </span>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="text-slate-500 hover:text-red-600"
                    aria-label="Remove coupon"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {activeOffers.some((o) => o.couponCode) && !appliedOffer && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {activeOffers
                    .filter((o) => o.couponCode)
                    .slice(0, 3)
                    .map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => applyCouponCode(o.couponCode)}
                        className="text-[11px] font-mono px-2 py-1 bg-white border border-slate-300 text-[#14294F] hover:border-[#2454D6]"
                      >
                        Use {o.couponCode}
                      </button>
                    ))}
                </div>
              )}
            </form>

            {/* Totals */}
            <div className="space-y-2.5 pt-4 border-t border-slate-200 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium text-[#14294F]">{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#2454D6]">
                  <span>Offer Discount</span>
                  <span className="font-semibold">-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charges</span>
                <span className="font-medium text-[#14294F]">
                  {deliveryFee === 0 ? 'Complimentary' : formatINR(deliveryFee)}
                </span>
              </div>
              {deliveryFee > 0 && (
                <p className="text-[11px] text-slate-500">
                  Complimentary shipping on orders of {formatINR(siteConfig.freeDeliveryThreshold)} or above.
                </p>
              )}
              <div className="flex justify-between pt-3 border-t border-slate-300 text-base font-bold text-[#14294F]">
                <span>Total Payable</span>
                <span>{formatINR(totalPayable)}</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-5 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] transition-colors"
              >
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={buildCartWhatsAppUrl({
                  items: cart,
                  subtotal,
                  discount,
                  deliveryFee,
                  total: totalPayable,
                  couponCode: appliedOffer?.couponCode,
                  whatsappNumber: siteConfig.whatsappNumber,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-white border border-[#14294F] text-[#14294F] text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Share Complete Bag via WhatsApp (Inquiry)
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
