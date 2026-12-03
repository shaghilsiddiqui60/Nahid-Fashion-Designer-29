import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Plus,
  Printer,
  Settings,
  ShoppingBag,
  Shield,
  Tag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { BOUTIQUE_IMAGES, OFFER_IMAGES } from '../data/starterCatalog';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  Category,
  Offer,
  OfferType,
  Order,
  OrderStatus,
  Product,
  SiteConfig,
  UserProfile,
} from '../types/store';
import { formatDateShort, formatINR, isOfferActiveNow, slugify } from '../utils/format';

type AdminTab =
  | 'overview'
  | 'media'
  | 'products'
  | 'categories'
  | 'offers'
  | 'orders'
  | 'customers'
  | 'cms'
  | 'settings';

interface UploadedMediaFile {
  filename: string;
  url: string;
  size: number;
  uploadedAt: string;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const OFFER_TYPES: OfferType[] = [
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

export function AdminDashboardPage() {
  const {
    user,
    authLoading,
    isAdmin,
    categories,
    products,
    offers,
    activeOffers,
    siteConfig,
    authError: storeAuthError,
    clearAuthError,
    signInWithGoogle,
    logout,
    showToast,
    seedStarterCatalog,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [guestOrders, setGuestOrders] = useState<Order[]>([]);
  const orders = useMemo(() => {
    const merged = [...firestoreOrders, ...guestOrders];
    merged.sort((a, b) => String(b.orderNumber).localeCompare(String(a.orderNumber)));
    return merged;
  }, [firestoreOrders, guestOrders]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [razorpayStatus, setRazorpayStatus] = useState(false);

  // Admin Panel Password Session (Bearer token stored strictly in React memory)
  const [adminBearerToken, setAdminBearerToken] = useState<string | null>(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [passwordConfigured, setPasswordConfigured] = useState(false);
  const [passwordManagedByEnv, setPasswordManagedByEnv] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Change Password Form State
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Media Library & Quick Offer Publish State
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMediaFile[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [quickOfferPhoto, setQuickOfferPhoto] = useState<string | null>(null);
  const [quickOfferTitle, setQuickOfferTitle] = useState('Boutique Special Offer');
  const [quickOfferType, setQuickOfferType] = useState<OfferType>('Todays Special');
  const [quickOfferCoupon, setQuickOfferCoupon] = useState('');
  const [quickOfferPublishing, setQuickOfferPublishing] = useState(false);
  const [showOfferGalleryPicker, setShowOfferGalleryPicker] = useState(false);
  const [showProdGalleryPicker, setShowProdGalleryPicker] = useState(false);

  // Order search & invoice print state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCatId, setPCatId] = useState(categories[0]?.id || 'bridal-lehengas');
  const [pDesc, setPDesc] = useState('');
  const [pFabric, setPFabric] = useState('');
  const [pOrigPrice, setPOrigPrice] = useState(25000);
  const [pDiscountPct, setPDiscountPct] = useState(10);
  const [pSizes, setPSizes] = useState('S, M, L, XL, Custom Fit');
  const [pColors, setPColors] = useState('Royal Blue, Ivory');
  const [pImages, setPImages] = useState<string[]>([BOUTIQUE_IMAGES.tealPearlSuit]);
  const [pImageUrlInput, setPImageUrlInput] = useState('');
  const [pStock, setPStock] = useState(5);
  const [pNewArrival, setPNewArrival] = useState(true);
  const [pBestSeller, setPBestSeller] = useState(false);
  const [pFeatured, setPFeatured] = useState(true);
  const [pSample, setPSample] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Category Form State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cImage, setCImage] = useState<string>(BOUTIQUE_IMAGES.plumMintLehenga);
  const [cOrder, setCOrder] = useState(1);
  const [cActive, setCActive] = useState(true);

  // Offer Form State
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [oTitle, setOTitle] = useState('');
  const [oDesc, setODesc] = useState('');
  const [oType, setOType] = useState<OfferType>('Todays Special');
  const [oBanner, setOBanner] = useState<string>(OFFER_IMAGES.buy2Get1Free);
  const [oDiscountType, setODiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [oDiscountValue, setODiscountValue] = useState(15);
  const [oCoupon, setOCoupon] = useState('');
  const [oMinOrder, setOMinOrder] = useState(5000);
  const [oUsageLimit, setOUsageLimit] = useState(100);
  const [oStartDate, setOStartDate] = useState('2026-01-01');
  const [oEndDate, setOEndDate] = useState('2027-06-30');
  const [oActive, setOActive] = useState(true);

  // CMS & Settings Form State
  const [cmsForm, setCmsForm] = useState<SiteConfig>(siteConfig);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  useEffect(() => {
    setCmsForm(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((r) => r.json())
      .then((d: { razorpayEnabled?: boolean }) => setRazorpayStatus(Boolean(d.razorpayEnabled)))
      .catch(() => {});
  }, []);

  const fetchAdminAuthStatus = useCallback(async () => {
    setAuthStatusLoading(true);
    try {
      const res = await fetch('/api/admin/auth/status');
      const data = (await res.json()) as { configured?: boolean; managedByEnv?: boolean };
      setPasswordConfigured(Boolean(data.configured));
      setPasswordManagedByEnv(Boolean(data.managedByEnv));
    } catch {
      setPasswordConfigured(false);
    } finally {
      setAuthStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAdminAuthStatus();
  }, [fetchAdminAuthStatus]);

  // Clear in-memory admin session if Firebase user signs out or loses admin status
  useEffect(() => {
    if (!isAdmin) {
      setAdminBearerToken(null);
    }
  }, [isAdmin]);

  const fetchAdminMedia = useCallback(async (tokenOverride?: string) => {
    const activeToken = tokenOverride || adminBearerToken;
    if (!activeToken) return;
    setLoadingMedia(true);
    try {
      const res = await fetch('/api/admin/media', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setAdminBearerToken(null);
        return;
      }
      const data = (await res.json()) as { files?: UploadedMediaFile[] };
      if (Array.isArray(data.files)) {
        setUploadedMedia(data.files);
      }
    } catch {
      // ignore transient network error
    } finally {
      setLoadingMedia(false);
    }
  }, [adminBearerToken]);

  useEffect(() => {
    if (isAdmin && adminBearerToken) {
      void fetchAdminMedia(adminBearerToken);
    }
  }, [isAdmin, adminBearerToken, fetchAdminMedia]);

  const fetchGuestOrders = useCallback(async (tokenOverride?: string) => {
    const activeToken = tokenOverride || adminBearerToken;
    if (!activeToken) return;
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as { orders?: Order[] };
        if (Array.isArray(data.orders)) {
          setGuestOrders(data.orders);
        }
      }
    } catch {
      // ignore offline server
    }
  }, [adminBearerToken]);

  useEffect(() => {
    if (!isAdmin || !adminBearerToken) return;
    void fetchGuestOrders(adminBearerToken);

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Order);
        setFirestoreOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubCustomers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setCustomers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    return () => {
      unsubOrders();
      unsubCustomers();
    };
  }, [isAdmin, adminBearerToken, fetchGuestOrders]);

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const totalRevenue = validOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const pendingOrders = orders.filter((o) =>
      ['Pending', 'Confirmed', 'Processing'].includes(o.status)
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'Delivered').length;
    return {
      totalOrders: orders.length,
      totalRevenue,
      pendingOrders,
      completedOrders,
      totalCustomers: customers.length,
      totalProducts: products.length,
      activeOffers: activeOffers.length,
    };
  }, [orders, customers.length, products.length, activeOffers.length]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.mobile.toLowerCase().includes(q) ||
        o.district.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const allLibraryImages = useMemo(() => {
    const uploaded = uploadedMedia.map((m) => ({
      url: m.url,
      label: m.filename,
      isUploaded: true,
      filename: m.filename,
    }));
    const studioOffers = Object.entries(OFFER_IMAGES).map(([key, url]) => ({
      url,
      label: `Offer: ${key}`,
      isUploaded: false,
      filename: '',
    }));
    const studioProducts = Object.entries(BOUTIQUE_IMAGES).map(([key, url]) => ({
      url,
      label: `Boutique: ${key}`,
      isUploaded: false,
      filename: '',
    }));
    return [...uploaded, ...studioOffers, ...studioProducts];
  }, [uploadedMedia]);

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });

  const uploadImageFile = async (file: File, folder: string): Promise<string | null> => {
    if (!adminBearerToken) {
      showToast('Please unlock the Admin Panel first.', 'error');
      return null;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('Photo size must be less than 8 MB.', 'error');
      return null;
    }
    setUploadingImg(true);
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          dataBase64,
          folder,
        }),
      });
      if (res.status === 401) {
        setAdminBearerToken(null);
        showToast('Admin session expired. Please unlock again.', 'error');
        return null;
      }
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast(data.error || 'Failed to upload photo.', 'error');
        return null;
      }
      await fetchAdminMedia(adminBearerToken);
      showToast('Photo uploaded and ready to use.', 'success');
      return data.url;
    } catch {
      showToast('Unable to upload photo. Please try a PNG, JPG, or WEBP image.', 'error');
      return null;
    } finally {
      setUploadingImg(false);
    }
  };

  const handleDeleteUploadedMedia = async (filename: string) => {
    if (!adminBearerToken || !filename) return;
    try {
      const res = await fetch(`/api/admin/media/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminBearerToken}` },
      });
      if (res.status === 401) {
        setAdminBearerToken(null);
        return;
      }
      if (res.ok) {
        setUploadedMedia((prev) => prev.filter((m) => m.filename !== filename));
        showToast('Photo removed from media library.', 'info');
      }
    } catch {
      showToast('Could not remove photo.', 'error');
    }
  };

  const handleSetupAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Failed to set admin password.');
        await fetchAdminAuthStatus();
        return;
      }
      setPasswordConfigured(true);
      setAdminBearerToken(data.token);
      setPasswordInput('');
      setConfirmPasswordInput('');
      showToast('Admin password saved and portal unlocked.', 'success');
    } catch {
      setAuthError('Network error while setting password.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleVerifyAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput) {
      setAuthError('Please enter your admin password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Incorrect password.');
        return;
      }
      setAdminBearerToken(data.token);
      setPasswordInput('');
      showToast('Admin panel unlocked.', 'success');
    } catch {
      setAuthError('Network error verifying password.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminBearerToken) return;
    if (newPassInput.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setChangingPass(true);
    try {
      const res = await fetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminBearerToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPassInput,
          newPassword: newPassInput,
        }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        showToast(data.error || 'Could not update password.', 'error');
        return;
      }
      setAdminBearerToken(data.token);
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      showToast('Admin panel password updated.', 'success');
    } catch {
      showToast('Network error updating password.', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  const handleQuickPublishPhotoToOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickOfferPhoto) return;
    setQuickOfferPublishing(true);
    const id = `offer-${Date.now().toString(36)}`;
    const safeTitle = quickOfferTitle.trim().slice(0, 140) || 'Boutique Special Offer';
    try {
      await setDoc(doc(db, 'offers', id), {
        id,
        title: safeTitle.length >= 2 ? safeTitle : 'Boutique Special Offer',
        description: `${safeTitle} — Available at Nahid Fashion Designer, Kasba Kandhala.`,
        offerType: quickOfferType,
        bannerImage: quickOfferPhoto,
        discountType: 'percentage',
        discountValue: 15,
        couponCode: quickOfferCoupon.trim().toUpperCase().slice(0, 32),
        minOrderAmount: 0,
        usageLimit: 500,
        usedCount: 0,
        startDate: new Date().toISOString().slice(0, 10) + 'T00:00:00Z',
        endDate: '2027-12-31T23:59:59Z',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Photo published directly to Exclusive Offers & Homepage slider!', 'success');
      setQuickOfferPhoto(null);
      setQuickOfferTitle('Boutique Special Offer');
      setQuickOfferCoupon('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `offers/${id}`);
    } finally {
      setQuickOfferPublishing(false);
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPCatId(categories[0]?.id || 'bridal-lehengas');
    setPDesc('');
    setPFabric('');
    setPOrigPrice(25000);
    setPDiscountPct(10);
    setPSizes('S, M, L, XL, Custom Fit');
    setPColors('Royal Blue, Ivory');
    setPImages([BOUTIQUE_IMAGES.tealPearlSuit]);
    setPStock(5);
    setPNewArrival(true);
    setPBestSeller(false);
    setPFeatured(true);
    setPSample(false);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === pCatId) || categories[0];
    const id = editingProductId || slugify(`${pName}-${Date.now().toString(36).slice(-4)}`);
    const slug = editingProductId
      ? products.find((p) => p.id === editingProductId)?.slug || slugify(pName)
      : slugify(pName);

    const orig = Math.max(0, Number(pOrigPrice));
    const pct = Math.min(95, Math.max(0, Number(pDiscountPct)));
    const disc = Math.round(orig * (1 - pct / 100));

    const sizesArr = pSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const colorsArr = pColors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 12);

    const payload: Record<string, unknown> = {
      id,
      name: pName.trim().slice(0, 160),
      slug,
      categoryId: cat?.id || 'bridal-lehengas',
      categoryName: cat?.name || 'Bridal Lehengas',
      description: pDesc.trim().slice(0, 3000),
      fabricDetails: pFabric.trim().slice(0, 600),
      originalPrice: orig,
      discountedPrice: disc,
      discountPercent: pct,
      sizes: sizesArr.length > 0 ? sizesArr : ['Custom Fit'],
      colors: colorsArr.length > 0 ? colorsArr : ['Signature'],
      images: pImages.length > 0 ? pImages.slice(0, 8) : [BOUTIQUE_IMAGES.tealPearlSuit],
      stock: Math.max(0, Number(pStock)),
      isNewArrival: pNewArrival,
      isBestSeller: pBestSeller,
      isFeatured: pFeatured,
      isSample: pSample,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingProductId) {
        const { id: _i, slug: _s, ...updateFields } = payload;
        await updateDoc(doc(db, 'products', editingProductId), updateFields);
        showToast('Product updated.', 'success');
      } else {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('New product added to catalog.', 'success');
      }
      resetProductForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
      showToast('Product deleted.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingCatId || slugify(cName);
    const payload = {
      name: cName.trim().slice(0, 100),
      slug: editingCatId ? categories.find((c) => c.id === editingCatId)?.slug || id : id,
      description: cDesc.trim().slice(0, 500),
      image: cImage.trim() || BOUTIQUE_IMAGES.plumMintLehenga,
      displayOrder: Math.max(0, Number(cOrder)),
      isActive: cActive,
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingCatId) {
        const { slug: _s, ...updateFields } = payload;
        await updateDoc(doc(db, 'categories', editingCatId), updateFields);
        showToast('Category updated.', 'success');
      } else {
        await setDoc(doc(db, 'categories', id), {
          id,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Category created.', 'success');
      }
      setEditingCatId(null);
      setCName('');
      setCDesc('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      await deleteDoc(doc(db, 'categories', catId));
      showToast('Category deleted.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingOfferId || `offer-${Date.now().toString(36)}`;
    const existingUsed = editingOfferId
      ? offers.find((o) => o.id === editingOfferId)?.usedCount || 0
      : 0;

    const payload = {
      title: oTitle.trim().slice(0, 140),
      description: oDesc.trim().slice(0, 1000),
      offerType: oType,
      bannerImage: oBanner.trim() || BOUTIQUE_IMAGES.plumMintLehenga,
      discountType: oDiscountType,
      discountValue: Math.max(0, Number(oDiscountValue)),
      couponCode: oCoupon.trim().toUpperCase().slice(0, 32),
      minOrderAmount: Math.max(0, Number(oMinOrder)),
      usageLimit: Math.max(0, Number(oUsageLimit)),
      usedCount: existingUsed,
      startDate: new Date(`${oStartDate}T00:00:00Z`).toISOString(),
      endDate: new Date(`${oEndDate}T23:59:59Z`).toISOString(),
      isActive: oActive,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingOfferId) {
        await updateDoc(doc(db, 'offers', editingOfferId), payload);
        showToast('Offer updated.', 'success');
      } else {
        await setDoc(doc(db, 'offers', id), {
          id,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Offer published to Exclusive Offers page.', 'success');
      }
      setEditingOfferId(null);
      setOTitle('');
      setODesc('');
      setOCoupon('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `offers/${id}`);
    }
  };

  const handleToggleOfferActive = async (offer: Offer) => {
    try {
      await updateDoc(doc(db, 'offers', offer.id), {
        isActive: !offer.isActive,
        updatedAt: serverTimestamp(),
      });
      showToast(`Offer ${!offer.isActive ? 'activated' : 'paused'}.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `offers/${offer.id}`);
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    try {
      await deleteDoc(doc(db, 'offers', offerId));
      showToast('Offer deleted.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `offers/${offerId}`);
    }
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    const statusNotes: Record<OrderStatus, string> = {
      Pending: 'Order received by Nahid Fashion Designer boutique.',
      Confirmed: 'Order confirmed by boutique tailoring team.',
      Processing: 'Garment stitching, embroidery inspection & finishing in progress.',
      Shipped: 'Dispatched via courier from Kasba Kandhala.',
      Delivered: 'Delivered to customer address.',
      Cancelled: 'Order cancelled by boutique administration.',
    };

    if (order.userId === 'guest') {
      if (!adminBearerToken) {
        showToast('Please unlock the Admin Panel first.', 'error');
        return;
      }
      try {
        const res = await fetch(
          `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/status`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminBearerToken}`,
            },
            body: JSON.stringify({ status: nextStatus }),
          }
        );
        if (!res.ok) {
          showToast('Failed to update guest order status.', 'error');
          return;
        }
        await fetchGuestOrders(adminBearerToken);
        showToast(`Order ${order.orderNumber} updated to ${nextStatus}.`, 'success');
      } catch {
        showToast('Unable to update order status.', 'error');
      }
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', order.trackingKey), {
        status: nextStatus,
        statusNote: statusNotes[nextStatus],
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Order ${order.orderNumber} updated to ${nextStatus}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'siteConfig', 'main'), {
        ...cmsForm,
        updatedAt: serverTimestamp(),
      });
      showToast('Website content and settings saved.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    try {
      await setDoc(doc(db, 'admins', newAdminUid.trim()), {
        uid: newAdminUid.trim(),
        email: newAdminEmail.trim(),
        addedAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      showToast('Admin access granted.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${newAdminUid.trim()}`);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-sm text-slate-500">
        Verifying administrator session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-[#F2F6FF] min-h-[80vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 p-8 text-center">
          <Shield className="w-8 h-8 text-[#2454D6] mx-auto mb-3" />
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            BOUTIQUE ADMINISTRATION
          </p>
          <h1 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
            Admin Sign In Required
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Sign in with your authorized boutique administrator Google account ({ADMIN_BOOTSTRAP_EMAIL}) to manage products, offers, and orders.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
          >
            Sign In with Google
          </button>
          {storeAuthError && (
            <div className="mt-4 p-3 border border-red-200 bg-red-50 text-xs text-red-800 text-left space-y-2">
              <p>{storeAuthError}</p>
              <button
                type="button"
                onClick={clearAuthError}
                className="underline font-semibold"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="bg-[#F2F6FF] min-h-[80vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 p-8 text-center">
          <Shield className="w-8 h-8 text-red-600 mx-auto mb-3" />
          <h1 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600 mb-4">
            You are signed in as <strong>{user.email}</strong>, which does not hold administrator permissions.
          </p>
          <p className="text-xs text-slate-500 mb-6">
            Sign in with <strong>{ADMIN_BOOTSTRAP_EMAIL}</strong> or ask the primary owner to add your UID ({user.uid}) in Settings.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-6 py-2.5 bg-[#14294F] text-white text-xs font-semibold"
          >
            Sign Out &amp; Switch Account
          </button>
        </div>
      </div>
    );
  }

  if (!adminBearerToken) {
    return (
      <div className="bg-[#F2F6FF] min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-sm p-8">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-full bg-[#F2F6FF] border border-slate-200 flex items-center justify-center mx-auto mb-3">
              {passwordConfigured ? (
                <Lock className="w-6 h-6 text-[#2454D6]" />
              ) : (
                <KeyRound className="w-6 h-6 text-[#2454D6]" />
              )}
            </div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-1.5">
              BOUTIQUE SECURITY LOCK
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
              {authStatusLoading
                ? 'Checking Security Status...'
                : passwordConfigured
                ? 'Admin Panel Login'
                : 'Set Admin Panel Password'}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {passwordConfigured
                ? 'Enter your Admin Panel password to unlock photos, exclusive offers, products, and customer orders.'
                : 'Create a strong Admin Panel password (minimum 8 characters) so only authorized boutique staff can open the dashboard.'}
            </p>
          </div>

          {!authStatusLoading && (
            <form
              onSubmit={passwordConfigured ? handleVerifyAdminPassword : handleSetupAdminPassword}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                  {passwordConfigured ? 'Admin Password' : 'New Admin Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={passwordConfigured ? 1 : 8}
                    autoFocus
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={
                      passwordConfigured ? 'Enter your admin password' : 'Minimum 8 characters'
                    }
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((prev) => !prev)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#14294F]"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {!passwordConfigured && (
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Confirm Admin Password
                  </label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter admin password"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Verifying...'
                  : passwordConfigured
                  ? 'Unlock Admin Panel'
                  : 'Save Password & Unlock'}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="truncate">{user.email}</span>
            <button
              type="button"
              onClick={() => void logout()}
              className="text-[#2454D6] font-semibold hover:underline shrink-0 ml-3"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F2F6FF] min-h-screen">
      {/* Top Admin Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#2454D6]">
              NAHID FASHION DESIGNER · ADMIN PORTAL
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#14294F]">
              Boutique Management Dashboard
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void seedStarterCatalog()}
              className="px-3.5 py-2 text-xs font-semibold border border-[#2454D6] text-[#2454D6] hover:bg-[#F2F6FF]"
            >
              Sync Starter Catalog
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminBearerToken(null);
                showToast('Admin Panel locked.', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-xs font-semibold text-[#14294F] hover:border-[#2454D6]"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Panel
            </button>
            <span className="text-xs text-slate-500 hidden sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={() => {
                setAdminBearerToken(null);
                void logout();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-xs font-semibold text-[#14294F]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Navigation + Workspace */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-1.5">
          {[
            { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
            { id: 'media', label: `Photos & Media (${uploadedMedia.length})`, icon: ImageIcon },
            { id: 'products', label: `Products (${products.length})`, icon: ShoppingBag },
            { id: 'categories', label: `Categories (${categories.length})`, icon: FolderKanban },
            { id: 'offers', label: `Exclusive Offers (${offers.length})`, icon: Tag },
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
            { id: 'cms', label: 'Website CMS', icon: Globe },
            { id: 'settings', label: 'Boutique Settings', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium border text-left transition-colors ${
                  tab === item.id
                    ? 'bg-[#2454D6] border-[#2454D6] text-white font-semibold'
                    : 'bg-white border-slate-200 text-[#14294F] hover:border-[#2454D6]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {/* A. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
                {[
                  { label: 'Total Revenue', val: formatINR(metrics.totalRevenue) },
                  { label: 'Total Orders', val: metrics.totalOrders },
                  { label: 'Pending / Active', val: metrics.pendingOrders },
                  { label: 'Delivered Orders', val: metrics.completedOrders },
                  { label: 'Customers', val: metrics.totalCustomers },
                  { label: 'Products', val: metrics.totalProducts },
                  { label: 'Active Offers', val: metrics.activeOffers },
                  { label: 'Categories', val: categories.length },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-slate-200 p-5">
                    <span className="block text-xs text-slate-500 mb-1">{kpi.label}</span>
                    <span className="font-serif text-2xl font-bold text-[#14294F]">{kpi.val}</span>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 p-6">
                <h2 className="font-serif text-xl font-semibold text-[#14294F] mb-4">
                  Recent Orders
                </h2>
                {orders.length === 0 ? (
                  <p className="text-sm text-slate-500">No orders recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Order #</th>
                          <th className="py-2 pr-3">Customer</th>
                          <th className="py-2 pr-3">District</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.slice(0, 8).map((o) => (
                          <tr key={o.id} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-mono font-semibold text-[#14294F]">
                              {o.orderNumber}
                            </td>
                            <td className="py-2.5 pr-3">{o.customerName}</td>
                            <td className="py-2.5 pr-3">{o.district}</td>
                            <td className="py-2.5 pr-3 font-semibold text-[#2454D6]">{o.status}</td>
                            <td className="py-2.5 text-right font-semibold">
                              {formatINR(o.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* A2. PHOTOS & MEDIA LIBRARY */}
          {tab === 'media' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                      Boutique Photos &amp; Media Library
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Upload new photos from your phone or computer and publish them directly to the Exclusive Offers section, Products, or Categories.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0] cursor-pointer rounded-lg">
                    <Upload className="w-4 h-4" />
                    {uploadingImg ? 'Uploading...' : 'Upload Boutique Photos'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      disabled={uploadingImg}
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        for (const file of files) {
                          await uploadImageFile(file, 'offers');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {loadingMedia ? (
                  <p className="text-xs text-slate-500 py-4">Loading uploaded photos...</p>
                ) : uploadedMedia.length === 0 ? (
                  <div className="border border-dashed border-slate-300 bg-[#F2F6FF]/60 rounded-xl p-8 text-center">
                    <ImageIcon className="w-8 h-8 text-[#2454D6] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[#14294F] mb-1">
                      No custom photos uploaded yet
                    </p>
                    <p className="text-xs text-slate-500">
                      Click &ldquo;Upload Boutique Photos&rdquo; above to add photos from your gallery. Once uploaded, you can send any photo directly to Offers or Products in one click.
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#2454D6] mb-3">
                      Your Uploaded Photos ({uploadedMedia.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {uploadedMedia.map((media) => (
                        <div
                          key={media.filename}
                          className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                        >
                          <div className="aspect-[4/5] bg-[#F2F6FF] overflow-hidden">
                            <SmartImage
                              src={media.url}
                              alt={media.filename}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="p-3 space-y-2 border-t border-slate-100">
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              {media.filename}
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickOfferPhoto(media.url);
                                  setQuickOfferTitle('Boutique Special Offer');
                                  setQuickOfferCoupon('');
                                }}
                                className="px-2.5 py-2 bg-[#2454D6] text-white text-[11px] font-semibold hover:bg-[#1B42B0]"
                              >
                                Add to Offers
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPImages((prev) =>
                                    prev.includes(media.url) ? prev : [media.url, ...prev].slice(0, 8)
                                  );
                                  setTab('products');
                                  showToast('Photo added to Product form.', 'success');
                                }}
                                className="px-2.5 py-2 border border-[#14294F] text-[#14294F] text-[11px] font-semibold hover:bg-[#F2F6FF]"
                              >
                                Add to Product
                              </button>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setCImage(media.url);
                                  setTab('categories');
                                  showToast('Photo selected for Category.', 'success');
                                }}
                                className="text-[11px] text-[#2454D6] font-semibold hover:underline"
                              >
                                Use in Category
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteUploadedMedia(media.filename)}
                                className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 p-6 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2454D6]">
                  Built-in Studio &amp; Offer Posters ({allLibraryImages.filter((i) => !i.isUploaded).length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {allLibraryImages
                    .filter((item) => !item.isUploaded)
                    .map((item) => (
                      <div
                        key={item.url}
                        className="border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col"
                      >
                        <div className="aspect-[4/5] bg-[#F2F6FF]">
                          <SmartImage
                            src={item.url}
                            alt={item.label}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="p-2 space-y-1.5 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setQuickOfferPhoto(item.url);
                              setQuickOfferTitle('Boutique Special Offer');
                              setQuickOfferCoupon('');
                            }}
                            className="w-full py-1.5 bg-[#2454D6] text-white text-[11px] font-semibold hover:bg-[#1B42B0]"
                          >
                            Add to Offers
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPImages((prev) =>
                                prev.includes(item.url) ? prev : [item.url, ...prev].slice(0, 8)
                              );
                              setTab('products');
                              showToast('Photo added to Product form.', 'success');
                            }}
                            className="w-full py-1 border border-slate-300 text-[#14294F] text-[11px] font-semibold hover:border-[#2454D6]"
                          >
                            Use in Product
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* B. PRODUCTS */}
          {tab === 'products' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProduct} className="bg-white border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                    {editingProductId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-[#2454D6] underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Category *</label>
                    <select
                      value={pCatId}
                      onChange={(e) => setPCatId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 bg-white"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Original Price (₹) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={pOrigPrice}
                      onChange={(e) => setPOrigPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Discount (%) *</label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      required
                      value={pDiscountPct}
                      onChange={(e) => setPDiscountPct(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Stock Quantity *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={pStock}
                      onChange={(e) => setPStock(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Sizes (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={pSizes}
                      onChange={(e) => setPSizes(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Colors (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={pColors}
                      onChange={(e) => setPColors(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Fabric &amp; Craftsmanship Details</label>
                  <input
                    type="text"
                    value={pFabric}
                    onChange={(e) => setPFabric(e.target.value)}
                    placeholder="Pure Katan Silk · Handloom Zari"
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Full Description</label>
                  <textarea
                    rows={3}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>

                {/* Image Management */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold">Product Photos</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingImg ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageFile(file, 'products');
                          if (url) setPImages((prev) => [...prev, url].slice(0, 8));
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowProdGalleryPicker((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#2454D6] text-[#2454D6] text-xs font-semibold hover:bg-[#F2F6FF]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {showProdGalleryPicker ? 'Hide Gallery' : 'Pick from Media'}
                    </button>
                    <input
                      type="url"
                      value={pImageUrlInput}
                      onChange={(e) => setPImageUrlInput(e.target.value)}
                      placeholder="Or paste https:// image URL"
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!pImageUrlInput.trim()) return;
                        setPImages((prev) => [...prev, pImageUrlInput.trim()].slice(0, 8));
                        setPImageUrlInput('');
                      }}
                      className="px-3 py-2 bg-[#14294F] text-white text-xs font-semibold"
                    >
                      Add URL
                    </button>
                  </div>
                  {showProdGalleryPicker && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 p-3 border border-slate-200 bg-[#F2F6FF]/60 rounded-lg max-h-56 overflow-y-auto">
                      {allLibraryImages.map((img) => (
                        <button
                          key={`prod-pick-${img.url}`}
                          type="button"
                          onClick={() => {
                            setPImages((prev) =>
                              prev.includes(img.url) ? prev : [...prev, img.url].slice(0, 8)
                            );
                          }}
                          className="aspect-[4/5] border border-slate-200 bg-white overflow-hidden hover:border-[#2454D6] rounded"
                        >
                          <SmartImage src={img.url} alt={img.label} className="w-full h-full object-contain" />
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {pImages.map((img, i) => (
                      <div key={`${img}-${i}`} className="relative w-20 h-16 border border-slate-200">
                        <SmartImage src={img} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute -top-1.5 -right-1.5 bg-red-600 text-white w-5 h-5 text-[10px] font-bold"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-5 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} />
                    Featured on Homepage
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={pNewArrival} onChange={(e) => setPNewArrival(e.target.checked)} />
                    New Arrival
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={pBestSeller} onChange={(e) => setPBestSeller(e.target.checked)} />
                    Best Seller
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={pSample} onChange={(e) => setPSample(e.target.checked)} />
                    Mark as Sample Listing
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingProductId ? 'Update Product' : 'Save Product'}
                </button>
              </form>

              <div className="bg-white border border-slate-200 p-6">
                <h3 className="font-serif text-lg font-semibold text-[#14294F] mb-4">
                  Catalog Products
                </h3>
                <div className="space-y-3">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <SmartImage
                          src={prod.images[0]}
                          alt={prod.name}
                          className="w-16 h-12 object-cover border border-slate-100 shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#14294F]">{prod.name}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {prod.categoryName} · {formatINR(prod.discountedPrice)} · Stock: {prod.stock}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(prod.id);
                            setPName(prod.name);
                            setPCatId(prod.categoryId);
                            setPDesc(prod.description);
                            setPFabric(prod.fabricDetails);
                            setPOrigPrice(prod.originalPrice);
                            setPDiscountPct(prod.discountPercent);
                            setPSizes(prod.sizes.join(', '));
                            setPColors(prod.colors.join(', '));
                            setPImages(prod.images);
                            setPStock(prod.stock);
                            setPNewArrival(prod.isNewArrival);
                            setPBestSeller(prod.isBestSeller);
                            setPFeatured(prod.isFeatured);
                            setPSample(prod.isSample);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-[#14294F] hover:border-[#2454D6]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(prod.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* C. CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveCategory} className="bg-white border border-slate-200 p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                  {editingCatId ? 'Edit Category' : 'Add Fashion Category'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Category Name *"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Display Order"
                    value={cOrder}
                    onChange={(e) => setCOrder(Number(e.target.value))}
                    className="px-3 py-2 text-sm border border-slate-300"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Image URL"
                      value={cImage}
                      onChange={(e) => setCImage(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageFile(file, 'categories');
                          if (url) setCImage(url);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                {cImage && (
                  <div className="flex items-center gap-3">
                    <SmartImage
                      src={cImage}
                      alt="Category preview"
                      className="w-16 h-16 object-cover border border-slate-200 rounded"
                    />
                    <span className="text-xs text-slate-500">Selected category photo</span>
                  </div>
                )}
                <textarea
                  rows={2}
                  placeholder="Short description..."
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={cActive} onChange={(e) => setCActive(e.target.checked)} />
                    Active on Storefront
                  </label>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
                  >
                    {editingCatId ? 'Update Category' : 'Create Category'}
                  </button>
                </div>
              </form>

              <div className="bg-white border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {categories.map((cat) => (
                  <div key={cat.id} className="border border-slate-200 p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <SmartImage src={cat.image} alt={cat.name} className="w-14 h-12 object-cover" />
                      <div>
                        <p className="text-sm font-semibold text-[#14294F]">{cat.name}</p>
                        <p className="text-xs text-slate-500">
                          Order #{cat.displayOrder} · {cat.isActive ? 'Active' : 'Hidden'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setCName(cat.name);
                          setCDesc(cat.description);
                          setCImage(cat.image);
                          setCOrder(cat.displayOrder);
                          setCActive(cat.isActive);
                        }}
                        className="px-2.5 py-1 text-xs border border-slate-300"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCategory(cat.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* D. OFFERS */}
          {tab === 'offers' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveOffer} className="bg-white border border-slate-200 p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                  {editingOfferId ? 'Edit Exclusive Offer' : 'Create Exclusive Offer & Coupon'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Offer Title *"
                    value={oTitle}
                    onChange={(e) => setOTitle(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300"
                  />
                  <select
                    value={oType}
                    onChange={(e) => setOType(e.target.value as OfferType)}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  >
                    {OFFER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={2}
                  placeholder="Offer description (optional)..."
                  value={oDesc}
                  onChange={(e) => setODesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={oDiscountType}
                    onChange={(e) => setODiscountType(e.target.value as 'percentage' | 'fixed')}
                    className="px-3 py-2 text-sm border border-slate-300 bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="Discount Value"
                    value={oDiscountValue}
                    onChange={(e) => setODiscountValue(Number(e.target.value))}
                    className="px-3 py-2 text-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Coupon Code (e.g. NAHID15)"
                    value={oCoupon}
                    onChange={(e) => setOCoupon(e.target.value.toUpperCase())}
                    className="px-3 py-2 text-sm font-mono uppercase border border-slate-300"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Min Order (₹)"
                    value={oMinOrder}
                    onChange={(e) => setOMinOrder(Number(e.target.value))}
                    className="px-3 py-2 text-sm border border-slate-300"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={oStartDate}
                      onChange={(e) => setOStartDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Expiry Date</label>
                    <input
                      type="date"
                      value={oEndDate}
                      onChange={(e) => setOEndDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Usage Limit</label>
                    <input
                      type="number"
                      min={0}
                      value={oUsageLimit}
                      onChange={(e) => setOUsageLimit(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                </div>

                {/* Offer Photo / Poster Picker & Upload */}
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-[#14294F]">
                    Offer Photo / Poster (Shows on Offers Page &amp; Homepage Slider)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F2F6FF] border border-[#2454D6] text-[#2454D6] text-xs font-semibold cursor-pointer hover:bg-[#E6EEFF]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingImg ? 'Uploading...' : 'Upload Offer Photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageFile(file, 'offers');
                          if (url) setOBanner(url);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowOfferGalleryPicker((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-[#14294F] text-xs font-semibold hover:border-[#2454D6]"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {showOfferGalleryPicker ? 'Hide Gallery' : 'Choose Uploaded Photo'}
                    </button>
                    <input
                      type="text"
                      value={oBanner}
                      onChange={(e) => setOBanner(e.target.value)}
                      placeholder="Or paste image URL / /uploads/..."
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300"
                    />
                  </div>

                  {showOfferGalleryPicker && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 p-3 border border-slate-200 bg-[#F2F6FF]/60 rounded-lg max-h-56 overflow-y-auto">
                      {allLibraryImages.map((img) => (
                        <button
                          key={`offer-pick-${img.url}`}
                          type="button"
                          onClick={() => {
                            setOBanner(img.url);
                            setShowOfferGalleryPicker(false);
                          }}
                          className={`aspect-[4/5] border bg-white overflow-hidden rounded ${
                            oBanner === img.url
                              ? 'border-2 border-[#2454D6]'
                              : 'border-slate-200 hover:border-[#2454D6]'
                          }`}
                        >
                          <SmartImage src={img.url} alt={img.label} className="w-full h-full object-contain" />
                        </button>
                      ))}
                    </div>
                  )}

                  {oBanner && (
                    <div className="flex items-center gap-3">
                      <div className="w-20 aspect-[4/5] border border-slate-200 bg-[#F2F6FF] rounded overflow-hidden">
                        <SmartImage
                          src={oBanner}
                          alt="Selected offer banner"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="text-xs text-slate-500">Selected Offer Poster Preview</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={oActive} onChange={(e) => setOActive(e.target.checked)} />
                    Offer Active
                  </label>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
                  >
                    {editingOfferId ? 'Update Offer' : 'Publish Offer'}
                  </button>
                </div>
              </form>

              <div className="bg-white border border-slate-200 p-6 space-y-3">
                {offers.map((offer) => {
                  const live = isOfferActiveNow(offer);
                  return (
                    <div
                      key={offer.id}
                      className="border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 aspect-[4/5] bg-[#F2F6FF] border border-slate-200 rounded overflow-hidden shrink-0">
                          <SmartImage
                            src={offer.bannerImage}
                            alt={offer.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#14294F]">
                            {offer.title}{' '}
                            <span className={`text-xs ml-2 ${live ? 'text-[#2454D6]' : 'text-red-600'}`}>
                              ({live ? 'Active' : 'Inactive / Expired'})
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {offer.offerType} · Coupon: {offer.couponCode || 'None'} · Ends{' '}
                            {formatDateShort(offer.endDate)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleOfferActive(offer)}
                          className="px-3 py-1.5 text-xs border border-slate-300"
                        >
                          {offer.isActive ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOfferId(offer.id);
                            setOTitle(offer.title);
                            setODesc(offer.description);
                            setOType(offer.offerType);
                            setOBanner(offer.bannerImage);
                            setODiscountType(offer.discountType);
                            setODiscountValue(offer.discountValue);
                            setOCoupon(offer.couponCode);
                            setOMinOrder(offer.minOrderAmount);
                            setOUsageLimit(offer.usageLimit);
                            setOStartDate(offer.startDate.slice(0, 10));
                            setOEndDate(offer.endDate.slice(0, 10));
                            setOActive(offer.isActive);
                          }}
                          className="px-3 py-1.5 text-xs border border-slate-300"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteOffer(offer.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* E. ORDERS */}
          {tab === 'orders' && (
            <div className="bg-white border border-slate-200 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                  Order Management
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order #, name, mobile..."
                    className="px-3 py-2 text-xs border border-slate-300"
                  />
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value as 'All' | OrderStatus)}
                    className="px-3 py-2 text-xs border border-slate-300 bg-white"
                  >
                    <option value="All">All Statuses</option>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No matching orders found.</p>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((o) => (
                    <div key={o.id} className="border border-slate-200 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div>
                          <span className="font-mono text-sm font-bold text-[#14294F]">
                            {o.orderNumber}
                          </span>
                          <span className="text-xs text-slate-500 ml-3">
                            {formatDateShort(o.createdAt)} · {o.paymentMethod} ({o.paymentStatus})
                          </span>
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                          <select
                            aria-label={`Order status for ${o.orderNumber}`}
                            value={o.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(o, e.target.value as OrderStatus)
                            }
                            className="px-3 py-1.5 text-xs font-semibold border border-[#2454D6] text-[#14294F] bg-[#F2F6FF]"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-slate-300 hover:border-[#2454D6]"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Invoice
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600">
                        <div>
                          <p className="font-semibold text-[#14294F]">{o.customerName}</p>
                          <p>
                            Mobile: {o.mobile} · WhatsApp: {o.whatsapp}
                          </p>
                          <p>
                            {o.addressLine}, {o.townOrVillage}, {o.district}, {o.state} - {o.pinCode}
                          </p>
                          {o.orderNotes && <p className="italic mt-1">Note: {o.orderNotes}</p>}
                        </div>
                        <div className="md:text-right tabular-nums">
                          <p>
                            {o.items.map((i) => `${i.name} (${i.size}/${i.color} ×${i.quantity})`).join(', ')}
                          </p>
                          <p className="text-sm font-bold text-[#14294F] mt-1">
                            Total: {formatINR(o.totalAmount)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* F. CUSTOMERS */}
          {tab === 'customers' && (
            <div className="bg-white border border-slate-200 p-6">
              <h2 className="font-serif text-xl font-semibold text-[#14294F] mb-4">
                Registered Customers
              </h2>
              {customers.length === 0 ? (
                <p className="text-sm text-slate-500">No customer profiles created yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 pr-3">Email</th>
                        <th className="py-2 pr-3">Phone / WhatsApp</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2 text-right">Total Spend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => {
                        const custOrders = orders.filter(
                          (o) => o.userId === c.uid && o.status !== 'Cancelled'
                        );
                        const spend = custOrders.reduce((s, o) => s + o.totalAmount, 0);
                        return (
                          <tr key={c.uid} className="border-b border-slate-100">
                            <td className="py-3 pr-3 font-semibold text-[#14294F]">
                              {c.displayName}
                            </td>
                            <td className="py-3 pr-3">{c.email}</td>
                            <td className="py-3 pr-3">
                              {c.phone || '—'} / {c.whatsapp || '—'}
                            </td>
                            <td className="py-3 pr-3">{custOrders.length}</td>
                            <td className="py-3 text-right font-semibold">{formatINR(spend)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* G. WEBSITE CMS */}
          {tab === 'cms' && (
            <form onSubmit={handleSaveSiteConfig} className="bg-white border border-slate-200 p-6 space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                Website Content &amp; Banners
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Hero Headline</label>
                  <input
                    type="text"
                    value={cmsForm.heroTitle}
                    onChange={(e) => setCmsForm({ ...cmsForm, heroTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Hero Image URL</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={cmsForm.heroImage}
                      onChange={(e) => setCmsForm({ ...cmsForm, heroImage: e.target.value })}
                      className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const url = await uploadImageFile(file, 'banners');
                          if (url) setCmsForm({ ...cmsForm, heroImage: url });
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Description</label>
                <textarea
                  rows={2}
                  value={cmsForm.heroSubtitle}
                  onChange={(e) => setCmsForm({ ...cmsForm, heroSubtitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">About Us Brand Story</label>
                <textarea
                  rows={3}
                  value={cmsForm.aboutStory}
                  onChange={(e) => setCmsForm({ ...cmsForm, aboutStory: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Craftsmanship &amp; Tailoring Note</label>
                <textarea
                  rows={3}
                  value={cmsForm.craftsmanshipNote}
                  onChange={(e) => setCmsForm({ ...cmsForm, craftsmanshipNote: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Hours</label>
                  <input
                    type="text"
                    value={cmsForm.businessHours}
                    onChange={(e) => setCmsForm({ ...cmsForm, businessHours: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Google Maps Embed / Link URL
                  </label>
                  <input
                    type="text"
                    value={cmsForm.mapEmbedUrl}
                    onChange={(e) => setCmsForm({ ...cmsForm, mapEmbedUrl: e.target.value })}
                    placeholder="https://www.google.com/maps/embed?..."
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Footer Boutique Summary</label>
                <textarea
                  rows={2}
                  value={cmsForm.footerAbout}
                  onChange={(e) => setCmsForm({ ...cmsForm, footerAbout: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
              >
                Save Website Content
              </button>
            </form>
          )}

          {/* H. SETTINGS */}
          {tab === 'settings' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveSiteConfig} className="bg-white border border-slate-200 p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold text-[#14294F]">
                  Business, Delivery &amp; SEO Settings
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Official WhatsApp Number</label>
                    <input
                      type="text"
                      value={cmsForm.whatsappNumber}
                      onChange={(e) => setCmsForm({ ...cmsForm, whatsappNumber: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Boutique Address</label>
                    <input
                      type="text"
                      value={cmsForm.address}
                      onChange={(e) => setCmsForm({ ...cmsForm, address: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Standard Delivery Fee (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={cmsForm.deliveryFee}
                      onChange={(e) =>
                        setCmsForm({ ...cmsForm, deliveryFee: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Complimentary Delivery Above (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cmsForm.freeDeliveryThreshold}
                      onChange={(e) =>
                        setCmsForm({ ...cmsForm, freeDeliveryThreshold: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">SEO Title</label>
                  <input
                    type="text"
                    value={cmsForm.seoTitle}
                    onChange={(e) => setCmsForm({ ...cmsForm, seoTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">SEO Description</label>
                  <textarea
                    rows={2}
                    value={cmsForm.seoDescription}
                    onChange={(e) => setCmsForm({ ...cmsForm, seoDescription: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#2454D6] text-white text-xs font-semibold"
                >
                  Save Boutique Settings
                </button>
              </form>

              <div className="bg-white border border-slate-200 p-6 space-y-3 text-sm">
                <h3 className="font-serif text-lg font-semibold text-[#14294F]">
                  Payment Gateway Status
                </h3>
                <p className="text-slate-600 text-xs leading-relaxed">
                  Cash on Delivery is active. Online payment gateway (Razorpay) is currently:{' '}
                  <strong className={razorpayStatus ? 'text-[#2454D6]' : 'text-amber-700'}>
                    {razorpayStatus ? 'Configured & Active' : 'Not Configured'}
                  </strong>
                  . To enable online UPI/Card payments, add <code>RAZORPAY_KEY_ID</code> and{' '}
                  <code>RAZORPAY_KEY_SECRET</code> in your server environment Secrets panel. Secret keys are never stored in browser code or Firestore.
                </p>
              </div>

              <div className="bg-white border border-slate-200 p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#2454D6]" />
                  <h3 className="font-serif text-lg font-semibold text-[#14294F]">
                    Admin Panel Password Security
                  </h3>
                </div>
                {passwordManagedByEnv ? (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Admin Panel login password is currently managed by your server environment secret{' '}
                    <code>ADMIN_PANEL_PASSWORD</code>. To change it, update that secret in Settings -&gt; Secrets.
                  </p>
                ) : (
                  <form onSubmit={handleChangeAdminPassword} className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Update the password required to unlock this Admin Dashboard.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="password"
                        required
                        placeholder="Current Password"
                        value={currentPassInput}
                        onChange={(e) => setCurrentPassInput(e.target.value)}
                        className="px-3 py-2 text-xs border border-slate-300"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="New Password (min 8 chars)"
                        value={newPassInput}
                        onChange={(e) => setNewPassInput(e.target.value)}
                        className="px-3 py-2 text-xs border border-slate-300"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Confirm New Password"
                        value={confirmNewPassInput}
                        onChange={(e) => setConfirmNewPassInput(e.target.value)}
                        className="px-3 py-2 text-xs border border-slate-300"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={changingPass}
                      className="px-5 py-2 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0] disabled:opacity-60"
                    >
                      {changingPass ? 'Updating...' : 'Update Admin Password'}
                    </button>
                  </form>
                )}
              </div>

              <form onSubmit={handleGrantAdmin} className="bg-white border border-slate-200 p-6 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-[#14294F]">
                  Authorize Additional Admin Staff
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Firebase User UID"
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Staff Email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#14294F] text-white text-xs font-semibold"
                  >
                    Grant Admin Access
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Quick Publish Photo to Exclusive Offers Modal */}
      {quickOfferPhoto && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickPublishPhotoToOffer}
            className="bg-white max-w-md w-full rounded-xl border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-lg font-semibold text-[#14294F]">
                Publish Photo to Exclusive Offers
              </h3>
              <button
                type="button"
                onClick={() => setQuickOfferPhoto(null)}
                className="text-xs text-slate-500 hover:text-[#14294F]"
              >
                Close
              </button>
            </div>
            <div className="w-36 mx-auto aspect-[4/5] bg-[#F2F6FF] border border-slate-200 rounded-lg overflow-hidden">
              <SmartImage
                src={quickOfferPhoto}
                alt="Offer photo preview"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14294F] mb-1">
                Offer Title *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={quickOfferTitle}
                onChange={(e) => setQuickOfferTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  Offer Category
                </label>
                <select
                  value={quickOfferType}
                  onChange={(e) => setQuickOfferType(e.target.value as OfferType)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 bg-white"
                >
                  {OFFER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14294F] mb-1">
                  Coupon (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. NAHID20"
                  value={quickOfferCoupon}
                  onChange={(e) => setQuickOfferCoupon(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-300"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setOBanner(quickOfferPhoto);
                  setOTitle(quickOfferTitle);
                  setOType(quickOfferType);
                  setOCoupon(quickOfferCoupon);
                  setQuickOfferPhoto(null);
                  setTab('offers');
                }}
                className="px-4 py-2 border border-slate-300 text-xs font-semibold text-[#14294F]"
              >
                Full Offer Options
              </button>
              <button
                type="submit"
                disabled={quickOfferPublishing}
                className="px-5 py-2 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0] disabled:opacity-60"
              >
                {quickOfferPublishing ? 'Publishing...' : 'Publish to Offers Now'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full p-8 border border-slate-300 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#14294F]">
                  {siteConfig.brandName}
                </h2>
                <p className="text-xs text-slate-600">{siteConfig.address}</p>
                <p className="text-xs text-slate-600">WhatsApp: {siteConfig.whatsappNumber}</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-[#14294F]">INVOICE</p>
                <p className="font-mono">{invoiceOrder.orderNumber}</p>
                <p>{formatDateShort(invoiceOrder.createdAt)}</p>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <p className="font-bold text-[#14294F]">Bill &amp; Ship To:</p>
              <p>{invoiceOrder.customerName}</p>
              <p>
                {invoiceOrder.addressLine}, {invoiceOrder.townOrVillage}, {invoiceOrder.district},{' '}
                {invoiceOrder.state} - {invoiceOrder.pinCode}
              </p>
              <p>Mobile: {invoiceOrder.mobile}</p>
            </div>

            <table className="w-full text-xs border-t border-b border-slate-200 tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="py-2">Garment</th>
                  <th className="py-2">Variant</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoiceOrder.items.map((item, idx) => (
                  <tr key={idx} className="border-b border-slate-100">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2">
                      {item.size} / {item.color}
                    </td>
                    <td className="py-2 text-center">{item.quantity}</td>
                    <td className="py-2 text-right">
                      {formatINR(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="text-xs space-y-1 text-right tabular-nums">
              <p>Subtotal: {formatINR(invoiceOrder.subtotal)}</p>
              {invoiceOrder.discountAmount > 0 && (
                <p>Discount: -{formatINR(invoiceOrder.discountAmount)}</p>
              )}
              <p>
                Delivery:{' '}
                {invoiceOrder.deliveryFee === 0
                  ? 'Complimentary'
                  : formatINR(invoiceOrder.deliveryFee)}
              </p>
              <p className="text-base font-bold text-[#14294F]">
                Total: {formatINR(invoiceOrder.totalAmount)}
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2454D6] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Invoice
              </button>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="px-4 py-2 border border-slate-300 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
