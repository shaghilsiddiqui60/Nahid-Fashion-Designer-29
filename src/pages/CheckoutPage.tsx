import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Order, OrderTracking, SavedAddress } from '../types/store';
import { formatINR } from '../utils/format';
import { buildCartWhatsAppUrl, buildGeneralWhatsAppUrl } from '../utils/whatsapp';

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

const LOCAL_TRACKING_KEY = 'nfd_local_tracking_v1';

function saveLocalTrackingFallback(tracking: OrderTracking) {
  try {
    const raw = localStorage.getItem(LOCAL_TRACKING_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, OrderTracking>) : {};
    map[tracking.trackingKey] = {
      ...tracking,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_TRACKING_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

function generateLocalOrderIds(mobileDigits: string) {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const hex = Math.floor(100000 + Math.random() * 900000).toString(16).toUpperCase().padStart(6, 'A').slice(0, 6);
  const orderNumber = `NFD-${ymd}-${hex}`;
  const last10 = mobileDigits.slice(-10);
  return {
    orderNumber,
    last10,
    trackingKey: `${orderNumber}-${last10}`,
  };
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
    authError,
    clearAuthError,
    signInWithGoogle,
    resendVerificationEmail,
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
  const [checkoutError, setCheckoutError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    trackingKey: string;
    totalAmount: number;
    paymentMethod: string;
    mobileLast10: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null))
      .then((data: PaymentConfig | null) => {
        if (data) setPaymentConfig(data);
      })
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
    const mobileLast10 = mobile.replace(/\D/g, '').slice(-10);
    const whatsappLast10 = (whatsapp || mobile).replace(/\D/g, '').slice(-10);

    const orderDoc: Order = {
      id: orderId,
      orderNumber: params.orderNumber,
      userId: user.uid,
      customerName: customerName.trim().slice(0, 120),
      mobile: mobileLast10,
      whatsapp: whatsappLast10,
      email: email.trim().slice(0, 160),
      addressLine: addressLine.trim().slice(0, 250),
      townOrVillage: townOrVillage.trim().slice(0, 120),
      district: district.trim().slice(0, 100),
      state: stateName.trim().slice(0, 100),
      pinCode: pinCode.replace(/\D/g, '').slice(0, 12),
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
        mobile: mobileLast10,
        whatsapp: whatsappLast10,
        addressLine: addressLine.trim(),
        townOrVillage: townOrVillage.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pinCode: pinCode.replace(/\D/g, ''),
      };
      const existingAddrs = userProfile.savedAddresses || [];
      const deduped = [
        newAddr,
        ...existingAddrs.filter((a) => a.addressLine !== newAddr.addressLine),
      ].slice(0, 5);
      batch.update(doc(db, 'users', user.uid), {
        phone: mobileLast10,
        whatsapp: whatsappLast10,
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
      trackingKey: params.trackingKey,
      totalAmount: params.validatedTotal,
      paymentMethod: params.method === 'COD' ? 'Cash on Delivery' : 'Online Payment (Verified)',
      mobileLast10,
    });
    showToast(`Order ${params.orderNumber} confirmed.`, 'success');
  };

  const validateCustomerFields = (): { error?: string; mobileDigits: string; whatsappDigits: string; pinDigits: string } => {
    const mobileDigits = mobile.replace(/\D/g, '');
    const whatsappDigits = (whatsapp || mobile).replace(/\D/g, '');
    const pinDigits = pinCode.replace(/\D/g, '');

    if (customerName.trim().length < 2) {
      return { error: 'Please enter your full name.', mobileDigits, whatsappDigits, pinDigits };
    }
    if (mobileDigits.length < 10) {
      return { error: 'Please enter a valid 10-digit mobile number.', mobileDigits, whatsappDigits, pinDigits };
    }
    if (whatsappDigits.length < 10) {
      return { error: 'Please enter a valid 10-digit WhatsApp number.', mobileDigits, whatsappDigits, pinDigits };
    }
    if (addressLine.trim().length < 3) {
      return { error: 'Please enter your house number and street address.', mobileDigits, whatsappDigits, pinDigits };
    }
    if (!townOrVillage.trim() || !district.trim() || !stateName.trim()) {
      return { error: 'Please fill in village/town, district, and state.', mobileDigits, whatsappDigits, pinDigits };
    }
    if (pinDigits.length !== 6) {
      return { error: 'Please enter a valid 6-digit PIN code.', mobileDigits, whatsappDigits, pinDigits };
    }
    return { mobileDigits, whatsappDigits, pinDigits };
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');

    const fieldCheck = validateCustomerFields();
    if (fieldCheck.error) {
      setCheckoutError(fieldCheck.error);
      showToast(fieldCheck.error, 'error');
      return;
    }

    if (paymentMethod === 'ONLINE_RAZORPAY' && !paymentConfig.razorpayEnabled) {
      const msg =
        'Online payment gateway is not configured on this server. Select Cash on Delivery (COD) or WhatsApp Inquiry.';
      setCheckoutError(msg);
      showToast(msg, 'error');
      return;
    }

    if (paymentMethod === 'ONLINE_RAZORPAY' && (!user || !user.emailVerified)) {
      const msg =
        'Please sign in with Google to use Online Payment, or choose Cash on Delivery (COD) to order directly.';
      setCheckoutError(msg);
      showToast(msg, 'info');
      return;
    }

    const requestPayload = {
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
        customerName: customerName.trim(),
        mobile: fieldCheck.mobileDigits.slice(-10),
        whatsapp: fieldCheck.whatsappDigits.slice(-10),
        email: email.trim(),
        addressLine: addressLine.trim(),
        townOrVillage: townOrVillage.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pinCode: fieldCheck.pinDigits,
        orderNotes: orderNotes.trim(),
      },
    };

    setSubmitting(true);
    try {
      // 1. Guest / Unverified Express Cash on Delivery Order Path
      if ((!user || !user.emailVerified) && paymentMethod === 'COD') {
        const res = await fetch('/api/orders/cod', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload),
        }).catch(() => null);

        const isJson = res?.headers.get('content-type')?.includes('application/json');
        if (res && isJson) {
          const data = (await res.json()) as {
            ok?: boolean;
            error?: string;
            orderNumber?: string;
            trackingKey?: string;
            totalAmount?: number;
            mobileLast10?: string;
          };
          if (!res.ok || !data.orderNumber || !data.trackingKey) {
            const errMsg = data.error || 'Please check your delivery details.';
            setCheckoutError(errMsg);
            showToast(errMsg, 'error');
            setSubmitting(false);
            return;
          }
          clearCart();
          setConfirmedOrder({
            orderNumber: data.orderNumber,
            trackingKey: data.trackingKey,
            totalAmount: data.totalAmount ?? totalAmount,
            paymentMethod: 'Cash on Delivery',
            mobileLast10: data.mobileLast10 || fieldCheck.mobileDigits.slice(-10),
          });
          showToast(`Order ${data.orderNumber} confirmed.`, 'success');
          setSubmitting(false);
          return;
        }

        // Static-host fallback if /api/orders/cod backend route is unavailable
        const ids = generateLocalOrderIds(fieldCheck.mobileDigits);
        saveLocalTrackingFallback({
          trackingKey: ids.trackingKey,
          orderId: ids.orderNumber,
          orderNumber: ids.orderNumber,
          userId: 'guest',
          status: 'Pending',
          paymentMethod: 'COD',
          paymentStatus: 'COD_Pending',
          totalAmount,
          itemCount: cart.reduce((acc, i) => acc + i.quantity, 0),
          district: district.trim().slice(0, 100),
          state: stateName.trim().slice(0, 100),
          statusNote: 'Order placed (Cash on Delivery). Please share your Order Number on WhatsApp for courier updates.',
        });
        clearCart();
        setConfirmedOrder({
          orderNumber: ids.orderNumber,
          trackingKey: ids.trackingKey,
          totalAmount,
          paymentMethod: 'Cash on Delivery',
          mobileLast10: ids.last10,
        });
        showToast(`Order ${ids.orderNumber} confirmed.`, 'success');
        setSubmitting(false);
        return;
      }

      // 2. Signed-In & Verified Customer Path (Firestore + Optional Server Validation)
      const validateRes = await fetch('/api/orders/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
      }).catch(() => null);

      let valData: {
        error?: string;
        orderNumber?: string;
        trackingKey?: string;
        subtotal?: number;
        discountAmount?: number;
        deliveryFee?: number;
        totalAmount?: number;
        appliedCoupon?: string;
      } = {};

      const validateIsJson = validateRes?.headers.get('content-type')?.includes('application/json');
      if (validateRes && validateIsJson) {
        valData = (await validateRes.json()) as typeof valData;
        if (!validateRes.ok || !valData.orderNumber || !valData.trackingKey) {
          const errMsg = valData.error || 'Please check your delivery details.';
          setCheckoutError(errMsg);
          showToast(errMsg, 'error');
          setSubmitting(false);
          return;
        }
      } else {
        const ids = generateLocalOrderIds(fieldCheck.mobileDigits);
        valData = {
          orderNumber: ids.orderNumber,
          trackingKey: ids.trackingKey,
          subtotal,
          discountAmount: discount,
          deliveryFee,
          totalAmount,
          appliedCoupon: appliedOffer?.couponCode || '',
        };
      }

      if (paymentMethod === 'COD') {
        await persistOrderToFirestore({
          orderNumber: valData.orderNumber!,
          trackingKey: valData.trackingKey!,
          validatedSubtotal: valData.subtotal ?? subtotal,
          validatedDiscount: valData.discountAmount ?? discount,
          validatedDeliveryFee: valData.deliveryFee ?? deliveryFee,
          validatedTotal: valData.totalAmount ?? totalAmount,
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
      const msg = 'Unable to complete checkout. Please check your details and try again.';
      setCheckoutError(msg);
      showToast(msg, 'error');
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const trackingPath = `/track-order?order=${encodeURIComponent(
      confirmedOrder.orderNumber
    )}&mobile=${encodeURIComponent(confirmedOrder.mobileLast10)}`;
    const fullTrackingUrl = `${window.location.origin}${trackingPath}`;

    const handleCopyTrackingLink = async () => {
      try {
        await navigator.clipboard.writeText(fullTrackingUrl);
        setCopiedLink(true);
        showToast('Order tracking link copied.', 'success');
        window.setTimeout(() => setCopiedLink(false), 2500);
      } catch {
        showToast('Please copy the tracking link from the box below.', 'info');
      }
    };

    return (
      <div className="bg-white min-h-[75vh] py-14 px-4">
        <div className="max-w-xl mx-auto border border-slate-200 bg-[#F2F6FF] p-7 sm:p-10 text-center">
          <CheckCircle2 className="w-11 h-11 text-[#2454D6] mx-auto mb-4" />
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            ORDER CONFIRMED
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#14294F] mb-3">
            Thank You for Your Order
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Your order is confirmed and assigned a live tracking link with NAHID FASHION DESIGNER.
          </p>

          <div className="bg-white border border-slate-200 p-5 text-left space-y-2.5 text-sm mb-5 tabular-nums">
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

          {/* Direct Shareable Order Tracking Link */}
          <div className="bg-white border border-[#2454D6]/30 p-4 text-left mb-6">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2454D6]">
                <Truck className="w-3.5 h-3.5" />
                Your Direct Order Tracking Link
              </span>
              <button
                type="button"
                onClick={() => void handleCopyTrackingLink()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#F2F6FF] border border-[#2454D6]/30 text-[#2454D6] hover:bg-[#2454D6] hover:text-white transition-colors"
              >
                {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
            <input
              type="text"
              readOnly
              value={fullTrackingUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="w-full px-3 py-2 text-xs font-mono text-[#14294F] bg-[#F2F6FF]/70 border border-slate-200 select-all focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to={trackingPath}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
            >
              <ExternalLink className="w-4 h-4" />
              Track Order Status
            </Link>
            <a
              href={buildGeneralWhatsAppUrl(
                siteConfig.whatsappNumber,
                `Hello NAHID FASHION DESIGNER, I placed Order ${confirmedOrder.orderNumber} (Total: ₹${confirmedOrder.totalAmount}).\nTracking Link: ${fullTrackingUrl}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#14294F] bg-white text-[#14294F] text-sm font-semibold hover:bg-slate-50"
            >
              <MessageCircle className="w-4 h-4" />
              Send on WhatsApp
            </a>
            {user && (
              <Link
                to="/account"
                className="px-5 py-3 border border-slate-300 bg-white text-[#14294F] text-sm font-semibold hover:border-[#2454D6]"
              >
                Order History
              </Link>
            )}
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
          {!user ? (
            <div className="border border-[#2454D6]/30 bg-[#F2F6FF] p-6">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-[#2454D6] mt-0.5 shrink-0" />
                <div className="flex-1">
                  <h2 className="font-serif text-lg font-semibold text-[#14294F] mb-1">
                    Quick Cash on Delivery or Sign In (Optional)
                  </h2>
                  <p className="text-sm text-slate-600 mb-4">
                    Fill in your address below to place a Cash on Delivery order immediately with an instant tracking link—or sign in with Google to save addresses &amp; view account history.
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
                      className="px-5 py-2.5 border border-[#14294F] text-[#14294F] text-xs font-semibold bg-white hover:bg-slate-50"
                    >
                      Use Email &amp; Password
                    </Link>
                  </div>
                  {authError && (
                    <div className="mt-3 p-3 border border-red-200 bg-red-50 text-xs text-red-800 flex items-start justify-between gap-2">
                      <span>{authError}</span>
                      <button
                        type="button"
                        onClick={clearAuthError}
                        className="underline font-semibold shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : !user.emailVerified ? (
            <div className="border border-amber-300 bg-amber-50 p-5 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">
                Email not verified yet ({user.email}). You can still place a Cash on Delivery (COD) order right away below, or verify your email for full account sync.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void resendVerificationEmail()}
                  className="px-3 py-1.5 bg-[#14294F] text-white font-semibold"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="px-3 py-1.5 border border-[#14294F] bg-white text-[#14294F] font-semibold"
                >
                  Refresh Status
                </button>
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

            {user && user.emailVerified && (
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
                    Pay in cash upon delivery. Direct tracking link issued immediately after confirmation.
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

            {checkoutError && (
              <div className="p-3.5 border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Confirming Your Order...'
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
              <span>Validated totals &amp; unique shareable order tracking link generated immediately.</span>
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
