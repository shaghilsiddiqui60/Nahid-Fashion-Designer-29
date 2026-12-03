import { doc, getDoc } from 'firebase/firestore';
import { Check, MessageCircle, PackageCheck, Search, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { db } from '../lib/firebase';
import type { OrderStatus, OrderTracking } from '../types/store';
import { formatDateShort, formatINR } from '../utils/format';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

const STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const { siteConfig } = useStore();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [mobile, setMobile] = useState(searchParams.get('mobile') || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<OrderTracking | null>(null);

  const performLookup = useCallback(async (ord: string, mob: string) => {
    const cleanOrd = ord.trim().toUpperCase();
    const cleanMob = mob.replace(/\D/g, '').slice(-10);
    if (!cleanOrd || cleanMob.length !== 10) {
      setErrorMsg('Enter your Order Number (e.g. NFD-...) and 10-digit mobile number.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setResult(null);
    const trackingKey = `${cleanOrd}-${cleanMob}`;
    let found: OrderTracking | null = null;

    // 1. Check Firestore orderTracking collection
    try {
      const snap = await getDoc(doc(db, 'orderTracking', trackingKey));
      if (snap.exists()) {
        found = snap.data() as OrderTracking;
      }
    } catch {
      // fall through to server / local lookup
    }

    // 2. Check Express server guest COD tracking endpoint
    if (!found) {
      try {
        const res = await fetch(
          `/api/orders/track?order=${encodeURIComponent(cleanOrd)}&mobile=${encodeURIComponent(cleanMob)}`
        );
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          found = (await res.json()) as OrderTracking;
        }
      } catch {
        // fall through to local fallback
      }
    }

    // 3. Check local browser fallback (for static deployments without Express server)
    if (!found) {
      try {
        const raw = localStorage.getItem('nfd_local_tracking_v1');
        if (raw) {
          const map = JSON.parse(raw) as Record<string, OrderTracking>;
          if (map[trackingKey]) found = map[trackingKey];
        }
      } catch {
        // ignore
      }
    }

    if (found) {
      setResult(found);
    } else {
      setErrorMsg(
        'No matching order found. Please verify your Order Number and 10-digit mobile number.'
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const o = searchParams.get('order');
    const m = searchParams.get('mobile');
    if (o && m) {
      void performLookup(o, m);
    }
  }, [searchParams, performLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber, mobile);
  };

  const currentStepIdx = result ? STEPS.indexOf(result.status) : -1;

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            ORDER TRACKING
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F] mb-2">
            Track Your Boutique Order
          </h1>
          <p className="text-sm text-slate-600">
            Enter your unique Order Number and registered 10-digit mobile number to view real-time tailoring and shipping status.
          </p>
        </div>
      </div>

      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        <form
          onSubmit={handleSubmit}
          className="border border-slate-200 p-6 bg-white grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
              Order Number *
            </label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. NFD-20261202-A1B2C3"
              className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 focus:outline-none focus:border-[#2454D6]"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
              Registered Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              {loading ? 'Checking...' : 'Track Order'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="p-4 border border-red-200 bg-red-50 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="border border-slate-200 bg-white p-6 sm:p-8 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Order Reference</p>
                <h2 className="font-mono text-xl font-bold text-[#14294F]">
                  {result.orderNumber}
                </h2>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xs text-slate-500">
                  {result.itemCount} {result.itemCount === 1 ? 'item' : 'items'} · {result.district}, {result.state}
                </p>
                <p className="text-lg font-bold text-[#14294F]">{formatINR(result.totalAmount)}</p>
              </div>
            </div>

            {result.status === 'Cancelled' ? (
              <div className="p-5 bg-red-50 border border-red-200 text-sm text-red-800">
                <strong className="block mb-1">Order Cancelled</strong>
                <span>{result.statusNote || 'This order has been cancelled.'}</span>
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {STEPS.map((step, idx) => {
                    const completed = idx <= currentStepIdx;
                    const active = idx === currentStepIdx;
                    return (
                      <div
                        key={step}
                        className={`p-4 border transition-colors ${
                          active
                            ? 'border-[#2454D6] bg-[#F2F6FF]'
                            : completed
                            ? 'border-[#14294F]/30 bg-white'
                            : 'border-slate-200 bg-slate-50/50 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            0{idx + 1}
                          </span>
                          {completed ? (
                            <Check className="w-4 h-4 text-[#2454D6]" />
                          ) : idx === 3 ? (
                            <Truck className="w-4 h-4 text-slate-400" />
                          ) : (
                            <PackageCheck className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <p className="text-sm font-semibold text-[#14294F]">
                          {step === 'Pending' ? 'Order Placed' : step}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-sm text-slate-600 bg-[#F2F6FF] p-4 border border-slate-200">
                  <strong className="text-[#14294F]">Latest Update:</strong> {result.statusNote} (Updated{' '}
                  {formatDateShort(result.updatedAt)})
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
              <span>
                Payment: {result.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Payment'} ·{' '}
                {result.paymentStatus === 'Paid_Verified' ? 'Paid & Verified' : 'Payable on Delivery'}
              </span>
              <a
                href={buildGeneralWhatsAppUrl(
                  siteConfig.whatsappNumber,
                  `Hello NAHID FASHION DESIGNER, I would like an update on my order ${result.orderNumber}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#2454D6] hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Ask About This Order on WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
