import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Order, SavedAddress } from '../types/store';
import { formatDateShort, formatINR } from '../utils/format';

export function AccountPage() {
  const {
    user,
    authLoading,
    isAdmin,
    userProfile,
    products,
    wishlistIds,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    sendPasswordReset,
    logout,
    refreshProfile,
    showToast,
  } = useStore();

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'profile' | 'addresses' | 'wishlist'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrFullName, setAddrFullName] = useState('');
  const [addrMobile, setAddrMobile] = useState('');
  const [addrWhatsapp, setAddrWhatsapp] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrTown, setAddrTown] = useState('');
  const [addrDistrict, setAddrDistrict] = useState('');
  const [addrState, setAddrState] = useState('Uttar Pradesh');
  const [addrPin, setAddrPin] = useState('');

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setWhatsapp(userProfile.whatsapp || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setOrders([]);
      return;
    }

    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Order);
        list.sort((a, b) => String(b.orderNumber).localeCompare(String(a.orderNumber)));
        setOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, [user]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(authEmail, authPassword);
      } else if (authMode === 'register') {
        await signUpWithEmail(authName, authEmail, authPassword);
      } else {
        await sendPasswordReset(authEmail);
        setAuthMode('login');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        showToast(
          'Email/Password sign-in must be enabled in Firebase Console → Authentication → Sign-in method. You can sign in immediately with Google.',
          'error'
        );
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 20),
        whatsapp: whatsapp.trim().slice(0, 20),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      showToast('Profile updated.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userProfile) return;
    const newAddr: SavedAddress = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || 'Home',
      fullName: addrFullName.trim(),
      mobile: addrMobile.trim(),
      whatsapp: addrWhatsapp.trim() || addrMobile.trim(),
      addressLine: addrLine.trim(),
      townOrVillage: addrTown.trim(),
      district: addrDistrict.trim(),
      state: addrState.trim(),
      pinCode: addrPin.trim(),
    };
    const next = [newAddr, ...(userProfile.savedAddresses || [])].slice(0, 10);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        savedAddresses: next,
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      setAddrFullName('');
      setAddrMobile('');
      setAddrWhatsapp('');
      setAddrLine('');
      setAddrTown('');
      setAddrDistrict('');
      setAddrPin('');
      showToast('Delivery address saved.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!user || !userProfile) return;
    const next = (userProfile.savedAddresses || []).filter((a) => a.id !== addrId);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        savedAddresses: next,
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      showToast('Address removed.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (!['Pending', 'Confirmed'].includes(order.status)) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', order.trackingKey), {
        status: 'Cancelled',
        statusNote: 'Cancelled by customer.',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Order ${order.orderNumber} cancelled.`, 'info');
      setSelectedOrder(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">
        Loading your boutique account...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white min-h-[80vh] py-14 px-4">
        <div className="max-w-md mx-auto border border-slate-200 bg-white p-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            CUSTOMER ACCOUNT
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#14294F] mb-2">
            {authMode === 'login'
              ? 'Sign In to Your Account'
              : authMode === 'register'
              ? 'Create Boutique Account'
              : 'Reset Your Password'}
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Access your saved delivery addresses, wishlist, and real-time order history.
          </p>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3 px-4 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] transition-colors mb-4"
          >
            Continue with Google
          </button>

          {authError && (
            <div className="mb-4 p-3 border border-red-200 bg-red-50 text-xs text-red-800 flex items-start justify-between gap-2">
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

          <div className="relative flex items-center justify-center my-5">
            <span className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-xs text-slate-400 uppercase tracking-wider">
              or
            </span>
            <span className="border-t border-slate-200 w-full" />
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#14294F] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
              />
            </div>

            {authMode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 bg-[#14294F] text-white text-sm font-semibold hover:bg-[#2454D6] disabled:opacity-50"
            >
              {authBusy
                ? 'Please wait...'
                : authMode === 'login'
                ? 'Sign In with Email'
                : authMode === 'register'
                ? 'Create Account'
                : 'Send Password Reset Email'}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs text-[#2454D6]">
            {authMode !== 'register' ? (
              <button type="button" onClick={() => setAuthMode('register')} className="hover:underline">
                New client? Create account
              </button>
            ) : (
              <button type="button" onClick={() => setAuthMode('login')} className="hover:underline">
                Already registered? Sign in
              </button>
            )}
            {authMode !== 'reset' && (
              <button type="button" onClick={() => setAuthMode('reset')} className="hover:underline">
                Forgot password?
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-1">
              CLIENT PORTAL
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#14294F]">
              Welcome, {userProfile?.displayName || user.displayName || 'Client'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0]"
              >
                <Shield className="w-3.5 h-3.5" />
                Open Admin Dashboard
              </Link>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#14294F] text-[#14294F] text-xs font-semibold bg-white hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {!user.emailVerified && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
            <span>
              Your email <strong>{user.email}</strong> is not verified yet. Please click the verification link in your inbox, then refresh status to view synced orders.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void resendVerificationEmail()}
                className="px-3 py-1.5 bg-[#14294F] text-white font-semibold"
              >
                Resend Verification Link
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
        </div>
      )}

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Tabs Sidebar */}
        <aside className="lg:col-span-3 space-y-1.5">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'profile', label: 'Account Settings', icon: UserIcon },
            { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
            { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium border transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#F2F6FF] border-[#2454D6] text-[#2454D6] font-semibold'
                    : 'bg-white border-slate-200 text-[#14294F] hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* Tab Body */}
        <div className="lg:col-span-9">
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
                Order History
              </h2>
              {orders.length === 0 ? (
                <div className="border border-slate-200 bg-[#F2F6FF] p-10 text-center">
                  <p className="text-sm text-slate-600 mb-4">You have not placed any orders yet.</p>
                  <Link
                    to="/collections"
                    className="inline-block px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
                  >
                    Explore Boutique Collections
                  </Link>
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="border border-slate-200 p-5 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <span className="font-mono text-sm font-bold text-[#14294F]">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-slate-500 ml-3">
                          {formatDateShort(order.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 tabular-nums">
                        <span className="text-xs font-semibold text-[#2454D6]">
                          {order.status}
                        </span>
                        <span className="text-sm font-bold text-[#14294F]">
                          {formatINR(order.totalAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-slate-600">
                        {order.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                      </span>
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&mobile=${encodeURIComponent(order.mobile.slice(-10))}`}
                          className="text-[#2454D6] font-semibold hover:underline"
                        >
                          Track Order
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedOrder(selectedOrder?.id === order.id ? null : order)
                          }
                          className="font-semibold text-[#14294F] hover:text-[#2454D6]"
                        >
                          {selectedOrder?.id === order.id ? 'Hide Details' : 'Order Details'}
                        </button>
                      </div>
                    </div>

                    {selectedOrder?.id === order.id && (
                      <div className="mt-4 pt-4 border-t border-slate-200 bg-[#F2F6FF] p-4 text-xs space-y-2">
                        <p>
                          <strong>Deliver to:</strong> {order.customerName}, {order.addressLine},{' '}
                          {order.townOrVillage}, {order.district}, {order.state} - {order.pinCode}
                        </p>
                        <p>
                          <strong>Contact:</strong> {order.mobile} · WhatsApp: {order.whatsapp}
                        </p>
                        <p>
                          <strong>Payment:</strong>{' '}
                          {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Payment'} (
                          {order.paymentStatus})
                        </p>
                        {['Pending', 'Confirmed'].includes(order.status) && (
                          <button
                            type="button"
                            onClick={() => void handleCancelOrder(order)}
                            className="mt-2 px-3 py-1.5 bg-white border border-red-300 text-red-700 font-semibold hover:bg-red-50"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="border border-slate-200 p-6 space-y-4 max-w-xl">
              <h2 className="font-serif text-2xl font-semibold text-[#14294F]">Account Settings</h2>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 focus:outline-none focus:border-[#2454D6]"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-6">
              <h2 className="font-serif text-2xl font-semibold text-[#14294F]">
                Saved Delivery Addresses
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(userProfile?.savedAddresses || []).map((addr) => (
                  <div key={addr.id} className="border border-slate-200 p-4 flex justify-between gap-3">
                    <div className="text-xs space-y-1">
                      <span className="font-semibold text-[#2454D6]">{addr.label}</span>
                      <p className="font-semibold text-[#14294F]">{addr.fullName}</p>
                      <p className="text-slate-600">
                        {addr.addressLine}, {addr.townOrVillage}, {addr.district}, {addr.state} -{' '}
                        {addr.pinCode}
                      </p>
                      <p className="text-slate-500">Mobile: {addr.mobile}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      className="text-slate-400 hover:text-red-600 self-start p-1"
                      aria-label="Remove address"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAddress} className="border border-slate-200 bg-[#F2F6FF] p-6 space-y-4">
                <h3 className="font-serif text-lg font-semibold text-[#14294F] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#2454D6]" />
                  Add New Address
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Label (Home / Studio)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Recipient Full Name *"
                    value={addrFullName}
                    onChange={(e) => setAddrFullName(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Number *"
                    value={addrMobile}
                    onChange={(e) => setAddrMobile(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="House number & street *"
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Village / Town *"
                    value={addrTown}
                    onChange={(e) => setAddrTown(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="District *"
                    value={addrDistrict}
                    onChange={(e) => setAddrDistrict(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State *"
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="PIN Code *"
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0]"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {activeTab === 'wishlist' && (
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-4">
                Saved Wishlist
              </h2>
              {wishlistProducts.length === 0 ? (
                <div className="border border-slate-200 bg-[#F2F6FF] p-10 text-center">
                  <p className="text-sm text-slate-600 mb-4">Your wishlist is currently empty.</p>
                  <Link
                    to="/collections"
                    className="inline-block px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
                  >
                    Browse Collections
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlistProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
