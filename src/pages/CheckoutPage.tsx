import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { CheckCircle2, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Order, OrderTracking, SavedAddress } from '../types/store';
import { formatINR } from '../utils/format';
import { buildCartWhatsAppUrl } from '../utils/whatsapp';

interface PaymentConfig {
  codEnabled: boolean;
  razorpayEnabled: boolean;
  razorpayKeyId: string | null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CheckoutPage() {
  const {
    cart,
    appliedOffer,
    siteConfig,
    user,
    userProfile,
    clearCart,
    showToast,
    signInWithGoogle,
    refreshProfile,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [townOrVillage, setTownOrVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [pinCode, setPinCode] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ONLINE_RAZORPAY'>('COD');

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    codEnabled: true,
    razorpayEnabled: false,
    razorpayKeyId: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    totalAmount: number;
    paymentMethod: string;
    mobileLast10: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((r) => r.json())
      .then((data: PaymentConfig) => setPaymentConfig(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (userProfile) {
      if (!customerName) setCustomerName(userProfile.displayName || '');
      if (!email) setEmail(userProfile.email || '');
      if (!mobile && userProfile.phone) setMobile(userProfile.phone);
      if (!whatsapp && userProfile.whatsapp) setWhatsapp(userProfile.whatsapp);
    } else if (user) {
      if (!customerName) setCustomerName(user.displayName || '');
      if (!email) setEmail(user.email || '');
    }
  }, [user, userProfile, customerName, email, mobile, whatsapp]);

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
  const totalAmount = netAfterDiscount + deliveryFee;

  const applySavedAddress = (addr: SavedAddress) => {
    setCustomerName(addr.fullName);
    setMobile(addr.mobile);
    setWhatsapp(addr.whatsapp);
    setAddressLine(addr.addressLine);
    setTownOrVillage(addr.townOrVillage);
    setDistrict(addr.district);
    setStateName(addr.state);
    setPinCode(addr.pinCode);
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const persistOrderToFirestore = async (params: {
    orderNumber: string;
    trackingKey: string;
    validatedSubtotal: number;
    validatedDiscount: number;
    validatedDeliveryFee: number;
    validatedTotal: number;
    appliedCoupon: string;
    method: 'COD' | 'ONLINE_RAZORPAY';
    paymentStatus: 'COD_Pending' | 'Paid_Verified';
    paymentReference: string;
  }) => {
    if (!user) throw new Error('Authentication required.');
    const orderId = params.orderNumber;
    const batch = writeBatch(db);

    const orderDoc: Order = {
      id: orderId,
      orderNumber: params.orderNumber,
      userId: user.uid,
      customerName: customerName.trim().slice(0, 120),
      mobile: mobile.trim().slice(0, 20),
      whatsapp: whatsapp.trim().slice(0, 20),
      email: email.trim().slice(0, 160),
      addressLine: addressLine.trim().slice(0, 250),
      townOrVillage: townOrVillage.trim().slice(0, 120),
      district: district.trim().slice(0, 100),
      state: stateName.trim().slice(0, 100),
      pinCode: pinCode.trim().slice(0, 12),
      orderNotes: orderNotes.trim().slice(0, 500),
      items: cart.map((i) => ({
        productId: i.productId,
        name: i.name,
        image: i.image,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        size: i.size,
        color: i.color,
      })),
      couponCode: params.appliedCoupon,
      subtotal: params.validatedSubtotal,
      discountAmount: params.validatedDiscount,
      deliveryFee: params.validatedDeliveryFee,
      totalAmount: params.validatedTotal,
      paymentMethod: params.method,
      paymentStatus: params.paymentStatus,
      paymentReference: params.paymentReference,
      status: 'Pending',
      trackingKey: params.trackingKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const trackingDoc: OrderTracking = {
      trackingKey: params.trackingKey,
      orderId,
      orderNumber: params.orderNumber,
      userId: user.uid,
      status: 'Pending',
      paymentMethod: params.method,
      paymentStatus: params.paymentStatus,
      totalAmount: params.validatedTotal,
      itemCount: cart.reduce((acc, i) => acc + i.quantity, 0),
      district: district.trim().slice(0, 100),
      state: stateName.trim().slice(0, 100),
      statusNote: 'Order received by Nahid Fashion Designer boutique.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'orders', orderId), orderDoc);
    batch.set(doc(db, 'orderTracking', params.trackingKey), trackingDoc);

    if (saveAddress && userProfile) {
      const newAddr: SavedAddress = {
        id: `addr-${Date.now()}`,
        label: townOrVillage.trim() || 'Primary Address',
        fullName: customerName.trim(),
        mobile: mobile.trim(),
        whatsapp: whatsapp.trim(),
        addressLine: addressLine.trim(),
        townOrVillage: townOrVillage.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
      };
      const existingAddrs = userProfile.savedAddresses || [];
      const deduped = [
        newAddr,
        ...existingAddrs.filter((a) => a.addressLine !== newAddr.addressLine),
      ].slice(0, 5);
      batch.update(doc(db, 'users', user.uid), {
        phone: mobile.trim().slice(0, 20),
        whatsapp: whatsapp.trim().slice(0, 20),
        savedAddresses: deduped,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }

    if (saveAddress) {
      await refreshProfile();
    }
    clearCart();
    setConfirmedOrder({
      orderNumber: params.orderNumber,
      totalAmount: params.validatedTotal,
      paymentMethod: params.method === 'COD' ? 'Cash on Delivery' : 'Online Payment (Verified)',
      mobileLast10: mobile.replace(/\D/g, '').slice(-10),
    });
    showToast(`Order ${params.orderNumber} confirmed.`, 'success');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Please sign in with Google or a verified account to complete checkout.', 'info');
      return;
    }
    if (paymentMethod === 'ONLINE_RAZORPAY' && !paymentConfig.razorpayEnabled) {
      showToast(
        'Online payment gateway is not configured on this server. Select Cash on Delivery or configure Razorpay keys.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      const validateRes = await fetch('/api/orders/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart,
          deliveryFee: siteConfig.deliveryFee,
          freeDeliveryThreshold: siteConfig.freeDeliveryThreshold,
          coupon: appliedOffer
            ? {
                code: appliedOffer.couponCode,
                discountType: appliedOffer.discountType,
                discountValue: appliedOffer.discountValue,
                minOrderAmount: appliedOffer.minOrderAmount,
                isActive: appliedOffer.isActive,
                endDate: appliedOffer.endDate,
              }
            : null,
          customer: {
            customerName,
            mobile,
            whatsapp,
            addressLine,
            townOrVillage,
            district,
            state: stateName,
            pinCode,
          },
        }),
      });

      const valData = (await validateRes.json()) as {
        error?: string;
        orderNumber?: string;
        trackingKey?: string;
        subtotal?: number;
        discountAmount?: number;
        deliveryFee?: number;
        totalAmount?: number;
        appliedCoupon?: string;
      };

      if (!validateRes.ok || !valData.orderNumber || !valData.trackingKey) {
        showToast(valData.error || 'Please check your delivery details.', 'error');
        setSubmitting(false);
        return;
      }

      if (paymentMethod === 'COD') {
        await persistOrderToFirestore({
          orderNumber: valData.orderNumber,
          trackingKey: valData.trackingKey,
          validatedSubtotal: valData.subtotal || subtotal,
          validatedDiscount: valData.discountAmount || 0,
          validatedDeliveryFee: valData.deliveryFee || 0,
          validatedTotal: valData.totalAmount || totalAmount,
          appliedCoupon: valData.appliedCoupon || '',
          method: 'COD',
          paymentStatus: 'COD_Pending',
          paymentReference: 'COD',
        });
        setSubmitting(false);
        return;
      }

      // Real Razorpay Gateway Flow
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !paymentConfig.razorpayKeyId) {
        showToast('Unable to load online payment checkout script.', 'error');
        setSubmitting(false);
        return;
      }

      const rzpRes = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: valData.totalAmount,
          receipt: valData.orderNumber,
        }),
      });
      const rzpOrder = (await rzpRes.json()) as { id?: string; error?: string };
      if (!rzpRes.ok || !rzpOrder.id) {
        showToast(rzpOrder.error || 'Could not initialize payment order.', 'error');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: paymentConfig.razorpayKeyId,
        amount: Math.round((valData.totalAmount || totalAmount) * 100),
        currency: 'INR',
        name: siteConfig.brandName,
        description: `Order ${valData.orderNumber}`,
        order_id: rzpOrder.id,
        prefill: {
          name: customerName,
          email: email || undefined,
          contact: mobile,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = (await verifyRes.json()) as {
              verified?: boolean;
              paymentReference?: string;
              error?: string;
            };
            if (!verifyRes.ok || !verifyData.verified || !verifyData.paymentReference) {
              showToast(verifyData.error || 'Payment verification failed.', 'error');
              setSubmitting(false);
              return;
            }
            await persistOrderToFirestore({
              orderNumber: valData.orderNumber!,
              trackingKey: valData.trackingKey!,
              validatedSubtotal: valData.subtotal || subtotal,
              validatedDiscount: valData.discountAmount || 0,
              validatedDeliveryFee: valData.deliveryFee || 0,
              validatedTotal: valData.totalAmount || totalAmount,
              appliedCoupon: valData.appliedCoupon || '',
              method: 'ONLINE_RAZORPAY',
              paymentStatus: 'Paid_Verified',
              paymentReference: verifyData.paymentReference,
            });
          } catch {
            showToast('Failed to finalize verified payment order.', 'error');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            showToast('Online payment cancelled before completion.', 'info');
          },
        },
      });
      rzp.open();
    } catch {
      showToast('Unable to complete checkout. Please try again.', 'error');
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="bg-white min-h-[75vh] py-16 px-4">
        <div className="max-w-xl mx-auto border border-slate-200 bg-[#F2F6FF] p-8 sm:p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#2454D6] mx-auto mb-4" />
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            ORDER CONFIRMED
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#14294F] mb-3">
            Thank You for Your Order
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Your order has been saved securely in our boutique database and is awaiting confirmation by NAHID FASHION DESIGNER.
          </p>

          <div className="bg-white border border-slate-200 p-5 text-left space-y-2.5 text-sm mb-6 tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500">Order Number</span>
              <span className="font-mono font-bold text-[#14294F]">{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Registered Mobile</span>
              <span className="font-medium text-[#14294F]">{confirmedOrder.mobileLast10}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment Method</span>
              <span className="font-medium text-[#14294F]">{confirmedOrder.paymentMethod}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 font-bold text-[#14294F]">
              <span>Total Payable</span>
              <span>{formatINR(confirmedOrder.totalAmount)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to={`/track-order?order=${encodeURIComponent(confirmedOrder.orderNumber)}&mobile=${encodeURIComponent(confirmedOrder.mobileLast10)}`}
              className="px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
            >
              Track Order Status
            </Link>
            <Link
              to="/account"
              className="px-6 py-3 border border-[#14294F] text-[#14294F] text-sm font-semibold hover:bg-white"
            >
              View Order History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-2xl font-semibold text-[#14294F] mb-3">
          No items in your bag to check out
        </h1>
        <Link
          to="/collections"
          className="inline-block px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold"
        >
          Explore Collections
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-1">
            SECURE CHECKOUT
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F]">
            Delivery &amp; Payment Details
          </h1>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-6">
          {!user || !user.emailVerified ? (
            <div className="border border-[#2454D6]/30 bg-[#F2F6FF] p-6">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-[#2454D6] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#14294F] mb-1">
                    Sign In to Confirm Your Order
                  </h2>
                  <p className="text-sm text-slate-600 mb-4">
                    For secure order tracking and private delivery protection, sign in with Google in one click—or share your bag directly as a WhatsApp inquiry.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0]"
                    >
                      Sign In with Google
                    </button>
                    <Link
                      to="/account"
                      className="px-5 py-2.5 border border-[#14294F] text-[#14294F] text-xs font-semibold bg-white"
                    >
                      Use Email &amp; Password
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            userProfile &&
            userProfile.savedAddresses.length > 0 && (
              <div className="border border-slate-200 p-5 bg-[#F2F6FF]">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Saved Delivery Addresses
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {userProfile.savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="text-left p-3.5 bg-white border border-slate-200 hover:border-[#2454D6] text-xs transition-colors"
                    >
                      <span className="font-semibold text-[#14294F] block">
                        {addr.fullName} ({addr.label})
                      </span>
                      <span className="text-slate-600 block mt-0.5">
                        {addr.addressLine}, {addr.townOrVillage}, {addr.district} - {addr.pinCode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          <form onSubmit={handlePlaceOrder} className="border border-slate-200 p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-xl font-semibold text-[#14294F] pb-3 border-b border-slate-200">
              Recipient &amp; Delivery Address
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  Mobile Number *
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="10-digit WhatsApp"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                House Number &amp; Street *
              </label>
              <input
                type="text"
                required
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House no., mohalla / street / landmark"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  Village or Town *
                </label>
                <input
                  type="text"
                  required
                  value={townOrVillage}
                  onChange={(e) => setTownOrVillage(e.target.value)}
                  placeholder="e.g. Kasba Kandhala"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  District *
                </label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Shamli"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  State *
                </label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  PIN Code *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="6-digit PIN"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                Order &amp; Tailoring Notes
              </label>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Optional sleeve length, blouse measurements, or delivery instructions..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
              />
            </div>

            {user && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="accent-[#2454D6]"
                />
                Save this address to my customer profile for future orders
              </label>
            )}

            {/* Payment Method */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#14294F]">
                Payment Method
              </h3>

              <label
                className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'COD'
                    ? 'border-[#2454D6] bg-[#F2F6FF]'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="mt-1 accent-[#2454D6]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#14294F]">
                    Cash on Delivery (COD)
                  </span>
                  <span className="block text-xs text-slate-600 mt-0.5">
                    Pay in cash upon delivery. Order is verified and confirmed with our boutique team.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'ONLINE_RAZORPAY'
                    ? 'border-[#2454D6] bg-[#F2F6FF]'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'ONLINE_RAZORPAY'}
                  onChange={() => setPaymentMethod('ONLINE_RAZORPAY')}
                  className="mt-1 accent-[#2454D6]"
                />
                <div className="flex-1">
                  <span className="block text-sm font-semibold text-[#14294F]">
                    Online Payment (UPI / Cards / NetBanking via Razorpay)
                  </span>
                  {paymentConfig.razorpayEnabled ? (
                    <span className="block text-xs text-slate-600 mt-0.5">
                      Encrypted payment gateway verification enabled.
                    </span>
                  ) : (
                    <span className="block text-xs text-amber-700 mt-1">
                      Gateway credentials (`RAZORPAY_KEY_ID` &amp; `RAZORPAY_KEY_SECRET`) are not configured yet on this server. Use Cash on Delivery or WhatsApp Inquiry.
                    </span>
                  )}
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || !user || !user.emailVerified}
              className="w-full py-3.5 px-6 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Processing Order...'
                : paymentMethod === 'COD'
                ? `Place COD Order (${formatINR(totalAmount)})`
                : `Pay ${formatINR(totalAmount)} Online`}
            </button>
          </form>
        </div>

        {/* Right: Order Breakdown */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="border border-slate-200 bg-[#F2F6FF] p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#14294F]">
              Bag Items ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h2>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color}`}
                  className="flex justify-between gap-3 bg-white p-3 border border-slate-200 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#14294F]">{item.name}</p>
                    <p className="text-slate-500 mt-0.5">
                      {item.size} · {item.color} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-[#14294F] tabular-nums shrink-0">
                    {formatINR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#2454D6]">
                  <span>Coupon ({appliedOffer?.couponCode})</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery</span>
                <span>{deliveryFee === 0 ? 'Complimentary' : formatINR(deliveryFee)}</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-slate-300 text-base font-bold text-[#14294F]">
                <span>Total Payable</span>
                <span>{formatINR(totalAmount)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600 pt-2">
              <ShieldCheck className="w-4 h-4 text-[#2454D6] shrink-0" />
              <span>Server-validated totals &amp; unique order tracking ID generated on confirmation.</span>
            </div>

            <a
              href={buildCartWhatsAppUrl({
                items: cart,
                subtotal,
                discount,
                deliveryFee,
                total: totalAmount,
                couponCode: appliedOffer?.couponCode,
                whatsappNumber: siteConfig.whatsappNumber,
                customerSummary: customerName
                  ? `${customerName}, ${mobile}, ${addressLine}, ${townOrVillage}, ${district} - ${pinCode}`
                  : undefined,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#14294F] text-[#14294F] text-xs font-semibold hover:bg-slate-50"
            >
              <MessageCircle className="w-4 h-4" />
              Send as WhatsApp Inquiry Instead
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
