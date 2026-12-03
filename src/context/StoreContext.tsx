import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SITE_CONFIG,
  LEGACY_OFFER_IDS,
  replaceLegacyImage,
  STARTER_CATEGORIES,
  STARTER_OFFERS,
  STARTER_PRODUCTS,
} from '../data/starterCatalog';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  CartItem,
  Category,
  Offer,
  Product,
  SiteConfig,
  UserProfile,
} from '../types/store';
import { isOfferActiveNow } from '../utils/format';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  categories: Category[];
  products: Product[];
  offers: Offer[];
  activeOffers: Offer[];
  siteConfig: SiteConfig;
  dataLoading: boolean;
  usingStarterFallback: boolean;
  cart: CartItem[];
  cartCount: number;
  appliedOffer: Offer | null;
  wishlistIds: string[];
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
  addToCart: (product: Product, size: string, color: string, quantity?: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  updateCartQty: (productId: string, size: string, color: string, quantity: number) => void;
  updateCartVariant: (
    productId: string,
    oldSize: string,
    oldColor: string,
    newSize: string,
    newColor: string
  ) => void;
  clearCart: () => void;
  applyCouponCode: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  seedStarterCatalog: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
    return `Google Sign-In is blocked on "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, or place a COD order directly without signing in.`;
  }
  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    message.includes('popup-closed-by-user')
  ) {
    return 'Google sign-in window was closed before completing login. Please try again.';
  }
  if (code === 'auth/operation-not-allowed' || message.includes('operation-not-allowed')) {
    return 'This sign-in method is not enabled in Firebase Authentication settings.';
  }
  if (code === 'auth/network-request-failed' || message.includes('network-request-failed')) {
    return 'Network connection error while contacting Google Sign-In. Please retry.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Incorrect email address or password. Please check and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a few minutes and try again.';
  }
  return message || 'Sign-in failed. Please try again.';
}

const CART_STORAGE_KEY = 'nfd_cart_v1';
const WISHLIST_STORAGE_KEY = 'nfd_wishlist_v1';
const COUPON_STORAGE_KEY = 'nfd_coupon_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [dbOffers, setDbOffers] = useState<Offer[]>([]);
  const [dbSiteConfig, setDbSiteConfig] = useState<SiteConfig | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CartItem[];
      return parsed.map((item) => ({
        ...item,
        image: replaceLegacyImage(item.image),
      }));
    } catch {
      return [];
    }
  });

  const [localWishlist, setLocalWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedCouponCode, setAppliedCouponCode] = useState<string>(() => {
    try {
      return localStorage.getItem(COUPON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  // Persist cart & coupon locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(localWishlist));
    } catch {
      // ignore
    }
  }, [localWishlist]);

  useEffect(() => {
    try {
      if (appliedCouponCode) {
        localStorage.setItem(COUPON_STORAGE_KEY, appliedCouponCode);
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [appliedCouponCode]);

  // Subscribe to public storefront collections
  useEffect(() => {
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setDataLoading(false);
    };

    const unsubCat = onSnapshot(
      query(collection(db, 'categories'), orderBy('displayOrder', 'asc')),
      (snap) => {
        setDbCategories(snap.docs.map((d) => d.data() as Category));
        markLoaded();
      },
      (err) => {
        markLoaded();
        handleFirestoreError(err, OperationType.LIST, 'categories');
      }
    );

    const unsubProd = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        setDbProducts(snap.docs.map((d) => d.data() as Product));
        markLoaded();
      },
      (err) => {
        markLoaded();
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );

    const unsubOffers = onSnapshot(
      collection(db, 'offers'),
      (snap) => {
        setDbOffers(snap.docs.map((d) => d.data() as Offer));
        markLoaded();
      },
      (err) => {
        markLoaded();
        handleFirestoreError(err, OperationType.LIST, 'offers');
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snap) => {
        if (snap.exists()) {
          setDbSiteConfig(snap.data() as SiteConfig);
        }
        markLoaded();
      },
      (err) => {
        markLoaded();
        handleFirestoreError(err, OperationType.GET, 'siteConfig/main');
      }
    );

    return () => {
      unsubCat();
      unsubProd();
      unsubOffers();
      unsubConfig();
    };
  }, []);

  const loadUserProfile = useCallback(async (firebaseUser: User) => {
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else if (firebaseUser.emailVerified) {
        const freshProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || 'Boutique Client',
          email: firebaseUser.email || '',
          phone: '',
          whatsapp: '',
          savedAddresses: [],
          wishlistIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, freshProfile);
        setUserProfile(freshProfile);
      }
    } catch {
      // Unverified email accounts or transient offline errors are handled gracefully
    }
  }, []);

  // Auth State & Admin Role Check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      let adminStatus =
        currentUser.email === ADMIN_BOOTSTRAP_EMAIL && currentUser.emailVerified;

      if (!adminStatus && currentUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
          adminStatus = adminSnap.exists();
        } catch {
          adminStatus = false;
        }
      }

      setIsAdmin(adminStatus);
      await loadUserProfile(currentUser);
      setAuthLoading(false);
    });

    return () => unsub();
  }, [loadUserProfile]);

  // Seed starter catalog into Firestore (used by Admin automatically on first sign-in if empty, or via Admin Dashboard)
  const seedStarterCatalog = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const batch = writeBatch(db);
      const starterProdIds = new Set(STARTER_PRODUCTS.map((p) => p.id));

      const [existingCats, existingProducts, existingOffers] = await Promise.all([
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'offers')),
      ]);

      const existingCatIds = new Set(existingCats.docs.map((d) => d.id));
      const existingProdIds = new Set<string>();
      const existingOfferIds = new Set<string>();

      existingProducts.docs.forEach((d) => {
        const data = d.data() as Product;
        const isOldSample =
          !starterProdIds.has(d.id) &&
          (data.isSample || data.images?.some((img) => img.includes('/src/assets/images/')));
        if (isOldSample) {
          batch.delete(d.ref);
        } else {
          existingProdIds.add(d.id);
        }
      });

      existingOffers.docs.forEach((d) => {
        if (LEGACY_OFFER_IDS.includes(d.id)) {
          batch.delete(d.ref);
        } else {
          existingOfferIds.add(d.id);
        }
      });

      for (const cat of STARTER_CATEGORIES) {
        const ref = doc(db, 'categories', cat.id);
        if (existingCatIds.has(cat.id)) {
          batch.update(ref, {
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            image: cat.image,
            displayOrder: cat.displayOrder,
            isActive: cat.isActive,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...cat,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const prod of STARTER_PRODUCTS) {
        const ref = doc(db, 'products', prod.id);
        if (existingProdIds.has(prod.id)) {
          batch.update(ref, {
            name: prod.name,
            slug: prod.slug,
            categoryId: prod.categoryId,
            categoryName: prod.categoryName,
            description: prod.description,
            fabricDetails: prod.fabricDetails,
            originalPrice: prod.originalPrice,
            discountedPrice: prod.discountedPrice,
            discountPercent: prod.discountPercent,
            sizes: prod.sizes,
            colors: prod.colors,
            images: prod.images,
            stock: prod.stock,
            isNewArrival: prod.isNewArrival,
            isBestSeller: prod.isBestSeller,
            isFeatured: prod.isFeatured,
            isSample: prod.isSample,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...prod,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const offer of STARTER_OFFERS) {
        const ref = doc(db, 'offers', offer.id);
        if (existingOfferIds.has(offer.id)) {
          batch.update(ref, {
            title: offer.title,
            description: offer.description,
            offerType: offer.offerType,
            bannerImage: offer.bannerImage,
            discountType: offer.discountType,
            discountValue: offer.discountValue,
            couponCode: offer.couponCode,
            minOrderAmount: offer.minOrderAmount,
            usageLimit: offer.usageLimit,
            usedCount: offer.usedCount,
            startDate: offer.startDate,
            endDate: offer.endDate,
            isActive: offer.isActive,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...offer,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      batch.set(doc(db, 'siteConfig', 'main'), {
        ...DEFAULT_SITE_CONFIG,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Boutique catalog synced with updated images.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'starter-seed');
    }
  }, [isAdmin, showToast]);

  // Auto-seed once if admin logs in and database is empty or still holds legacy sample offers/images
  useEffect(() => {
    if (!isAdmin || dataLoading) return;
    const autoCheckAndSeed = async () => {
      try {
        const [catSnap, offerSnap] = await Promise.all([
          getDocs(collection(db, 'categories')),
          getDocs(collection(db, 'offers')),
        ]);
        const hasLegacyOffers =
          offerSnap.empty ||
          offerSnap.docs.some((d) => LEGACY_OFFER_IDS.includes(d.id));
        const hasLegacy =
          catSnap.empty ||
          hasLegacyOffers ||
          catSnap.docs.some((d) => String((d.data() as Category).image).includes('/src/assets/images/')) ||
          Boolean(dbSiteConfig?.heroImage?.includes('/src/assets/images/'));
        if (hasLegacy) {
          await seedStarterCatalog();
        }
      } catch {
        // ignore
      }
    };
    void autoCheckAndSeed();
  }, [isAdmin, dataLoading, dbSiteConfig, seedStarterCatalog]);

  const usingStarterFallback = dbCategories.length === 0 && dbProducts.length === 0;
  const categories = useMemo(
    () =>
      (dbCategories.length > 0 ? dbCategories : STARTER_CATEGORIES).map((c) => ({
        ...c,
        image: replaceLegacyImage(c.image),
      })),
    [dbCategories]
  );
  const products = useMemo(
    () =>
      (dbProducts.length > 0 ? dbProducts : STARTER_PRODUCTS).map((p) => ({
        ...p,
        images: (p.images || []).map((img) => replaceLegacyImage(img)),
      })),
    [dbProducts]
  );
  const offers = useMemo(() => {
    const onlyLegacySampleOffers =
      dbOffers.length > 0 && dbOffers.every((o) => LEGACY_OFFER_IDS.includes(o.id));
    const source = dbOffers.length > 0 && !onlyLegacySampleOffers ? dbOffers : STARTER_OFFERS;
    return source.map((o) => ({
      ...o,
      bannerImage: replaceLegacyImage(o.bannerImage),
    }));
  }, [dbOffers]);
  const siteConfig = useMemo(() => {
    const base = dbSiteConfig || DEFAULT_SITE_CONFIG;
    return {
      ...base,
      heroImage: replaceLegacyImage(base.heroImage),
    };
  }, [dbSiteConfig]);

  const activeOffers = useMemo(() => offers.filter(isOfferActiveNow), [offers]);

  const appliedOffer = useMemo(() => {
    if (!appliedCouponCode) return null;
    const found = activeOffers.find(
      (o) => o.couponCode.toUpperCase() === appliedCouponCode.toUpperCase()
    );
    return found || null;
  }, [activeOffers, appliedCouponCode]);

  const wishlistIds = userProfile ? userProfile.wishlistIds : localWishlist;

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const addToCart = useCallback(
    (product: Product, size: string, color: string, quantity = 1) => {
      if (product.stock <= 0) {
        showToast('This piece is currently out of stock.', 'error');
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size && i.color === color
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(50, updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            image: product.images[0] || '',
            unitPrice: product.discountedPrice,
            originalPrice: product.originalPrice,
            quantity,
            size,
            color,
            availableSizes: product.sizes,
            availableColors: product.colors,
          },
        ];
      });
      showToast(`Added "${product.name}" to your shopping bag.`, 'success');
    },
    [showToast]
  );

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
    );
  }, []);

  const updateCartQty = useCallback(
    (productId: string, size: string, color: string, quantity: number) => {
      if (quantity < 1) {
        removeFromCart(productId, size, color);
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.size === size && i.color === color
            ? { ...i, quantity: Math.min(50, quantity) }
            : i
        )
      );
    },
    [removeFromCart]
  );

  const updateCartVariant = useCallback(
    (
      productId: string,
      oldSize: string,
      oldColor: string,
      newSize: string,
      newColor: string
    ) => {
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.size === oldSize && i.color === oldColor
            ? { ...i, size: newSize, color: newColor }
            : i
        )
      );
    },
    []
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCouponCode('');
  }, []);

  const applyCouponCode = useCallback(
    (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) return { ok: false, message: 'Enter a coupon code.' };
      const match = activeOffers.find((o) => o.couponCode.toUpperCase() === clean);
      if (!match) {
        return { ok: false, message: 'Coupon code is invalid or expired.' };
      }
      const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      if (match.minOrderAmount > 0 && subtotal < match.minOrderAmount) {
        return {
          ok: false,
          message: `Minimum order of ₹${match.minOrderAmount.toLocaleString('en-IN')} required for ${clean}.`,
        };
      }
      setAppliedCouponCode(clean);
      showToast(`Coupon ${clean} applied.`, 'success');
      return { ok: true, message: `Coupon ${clean} applied.` };
    },
    [activeOffers, cart, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCouponCode('');
    showToast('Coupon removed.', 'info');
  }, [showToast]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlistIds.includes(productId);
      const nextList = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [...wishlistIds, productId];

      if (user && user.emailVerified && userProfile) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            wishlistIds: nextList.slice(0, 100),
            updatedAt: serverTimestamp(),
          });
          setUserProfile({ ...userProfile, wishlistIds: nextList });
          showToast(
            exists ? 'Removed from wishlist.' : 'Saved to your wishlist.',
            'success'
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        setLocalWishlist(nextList);
        showToast(
          exists ? 'Removed from wishlist.' : 'Saved to wishlist.',
          'success'
        );
      }
    },
    [wishlistIds, user, userProfile, showToast]
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully with Google.', 'success');
      return true;
    } catch (err) {
      const friendly = formatFirebaseAuthError(err);
      setAuthError(friendly);
      showToast(friendly, 'error');
      return false;
    }
  }, [showToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      try {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Signed in successfully.', 'success');
      } catch (err) {
        const friendly = formatFirebaseAuthError(err);
        setAuthError(friendly);
        throw new Error(friendly);
      }
    },
    [showToast]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name });
        await sendEmailVerification(cred.user);
        showToast('Account created. Please check your email inbox to verify your address.', 'success');
      } catch (err) {
        const friendly = formatFirebaseAuthError(err);
        setAuthError(friendly);
        throw new Error(friendly);
      }
    },
    [showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification link sent to your email address.', 'success');
    } catch (err) {
      const friendly = formatFirebaseAuthError(err);
      showToast(friendly, 'error');
    }
  }, [showToast]);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      setAuthError(null);
      try {
        await sendPasswordResetEmail(auth, email);
        showToast('Password reset link sent to your email.', 'success');
      } catch (err) {
        const friendly = formatFirebaseAuthError(err);
        setAuthError(friendly);
        throw new Error(friendly);
      }
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    showToast('You have signed out.', 'info');
  }, [showToast]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload().catch(() => {});
      await loadUserProfile(auth.currentUser);
    }
  }, [loadUserProfile]);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        isAdmin,
        userProfile,
        categories,
        products,
        offers,
        activeOffers,
        siteConfig,
        dataLoading,
        usingStarterFallback,
        cart,
        cartCount,
        appliedOffer,
        wishlistIds,
        toasts,
        showToast,
        dismissToast,
        addToCart,
        removeFromCart,
        updateCartQty,
        updateCartVariant,
        clearCart,
        applyCouponCode,
        removeCoupon,
        toggleWishlist,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        sendPasswordReset,
        logout,
        refreshProfile,
        seedStarterCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
