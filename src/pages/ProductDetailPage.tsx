import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Review } from '../types/store';
import { formatDateShort, formatINR } from '../utils/format';
import { buildProductWhatsAppUrl } from '../utils/whatsapp';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    products,
    addToCart,
    toggleWishlist,
    wishlistIds,
    user,
    isAdmin,
    siteConfig,
    showToast,
    signInWithGoogle,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setActiveImgIdx(0);
    setSelectedSize(product.sizes[0] || 'Custom Fit');
    setSelectedColor(product.colors[0] || 'Signature');
    setQuantity(1);

    const unsub = onSnapshot(
      query(collection(db, 'products', product.id, 'reviews'), orderBy('createdAt', 'desc')),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as Review));
      },
      () => {
        // Starter fallback product may not exist in Firestore yet before admin sync
        setReviews([]);
      }
    );

    return () => unsub();
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#14294F] mb-3">
          Garment Not Found
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          This piece may have been archived or moved to a new collection.
        </p>
        <Link
          to="/collections"
          className="inline-block px-6 py-3 bg-[#2454D6] text-white text-sm font-semibold"
        >
          Browse Collections
        </Link>
      </div>
    );
  }

  const isWishlisted = wishlistIds.includes(product.id);
  const relatedProducts = products
    .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.isFeatured))
    .slice(0, 3);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified account to submit a review.', 'info');
      return;
    }
    if (comment.trim().length < 3) {
      showToast('Please write at least 3 characters for your review.', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      const reviewId = `rev-${Date.now()}`;
      await setDoc(doc(db, 'products', product.id, 'reviews', reviewId), {
        id: reviewId,
        productId: product.id,
        userId: user.uid,
        authorName: user.displayName || 'Verified Client',
        rating,
        comment: comment.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      setComment('');
      setRating(5);
      showToast('Thank you! Your review has been published.', 'success');
    } catch (err) {
      showToast('Ensure this product is synced to Firestore before posting reviews.', 'error');
      handleFirestoreError(err, OperationType.CREATE, `products/${product.id}/reviews`);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await deleteDoc(doc(db, 'products', product.id, 'reviews', reviewId));
      showToast('Review removed.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}/reviews/${reviewId}`);
    }
  };

  return (
    <div className="bg-white">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        {/* Breadcrumb */}
        <nav className="text-xs text-slate-500 mb-6 flex items-center gap-2">
          <Link to="/" className="hover:text-[#2454D6]">
            Home
          </Link>
          <span>/</span>
          <Link to="/collections" className="hover:text-[#2454D6]">
            Collections
          </Link>
          <span>/</span>
          <span className="text-[#14294F] font-medium truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Gallery & Zoom */}
          <div className="lg:col-span-7 space-y-4">
            <div
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={(e) => {
                if (!zoomed) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setZoomPos({ x, y });
              }}
              className="relative aspect-[4/5] sm:aspect-[4/4] w-full rounded-xl overflow-hidden bg-[#F2F6FF] border border-slate-200 cursor-zoom-in"
            >
              <img
                src={product.images[activeImgIdx] || product.images[0]}
                alt={`${product.name} view ${activeImgIdx + 1}`}
                referrerPolicy="no-referrer"
                style={
                  zoomed
                    ? {
                        transform: 'scale(1.85)',
                        transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                      }
                    : undefined
                }
                className="w-full h-full object-contain transition-transform duration-200"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed((z) => !z);
                }}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/95 border border-slate-200 text-xs font-medium text-[#14294F]"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                {zoomed ? 'Reset Zoom' : 'Inspect Weave'}
              </button>
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImgIdx(idx);
                      setZoomed(false);
                    }}
                    className={`aspect-[4/5] overflow-hidden border bg-[#F2F6FF] transition-colors ${
                      activeImgIdx === idx
                        ? 'border-[#2454D6] ring-1 ring-[#2454D6]'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <SmartImage
                      src={img}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span>{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className={product.stock > 0 ? 'text-[#14294F] font-medium' : 'text-red-700 font-medium'}>
                  {product.stock > 0 ? `In Stock (${product.stock} available)` : 'Out of Stock'}
                </span>
                {avgRating && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#14294F] font-medium">
                      <Star className="w-3.5 h-3.5 fill-[#2454D6] text-[#2454D6]" />
                      {avgRating} ({reviews.length})
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-serif text-3xl font-semibold text-[#14294F] leading-tight mb-4">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-2xl font-bold text-[#14294F]">
                  {formatINR(product.discountedPrice)}
                </span>
                {product.discountPercent > 0 && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatINR(product.originalPrice)}
                    </span>
                    <span className="text-sm font-semibold text-[#2454D6]">
                      Save {product.discountPercent}%
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed border-t border-slate-200 pt-5">
              {product.description}
            </p>

            <div className="bg-[#F2F6FF] border border-slate-200 p-4 text-xs text-[#14294F]">
              <span className="font-semibold block mb-1">Fabric &amp; Craftsmanship</span>
              {product.fabricDetails}
            </div>

            {/* Size Selection */}
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Select Size
              </span>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`px-3.5 py-2 text-xs font-semibold border transition-colors ${
                      selectedSize === size
                        ? 'bg-[#14294F] text-white border-[#14294F]'
                        : 'bg-white text-[#14294F] border-slate-300 hover:border-[#2454D6]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Selection */}
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Select Color
              </span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`px-3.5 py-2 text-xs font-semibold border transition-colors ${
                      selectedColor === color
                        ? 'bg-[#2454D6] text-white border-[#2454D6]'
                        : 'bg-white text-[#14294F] border-slate-300 hover:border-[#2454D6]'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quantity
              </span>
              <div className="inline-flex items-center rounded-lg overflow-hidden border border-slate-300">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="h-10 w-10 flex items-center justify-center text-[#14294F] hover:bg-slate-50"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock || 10, q + 1))}
                  aria-label="Increase quantity"
                  className="h-10 w-10 flex items-center justify-center text-[#14294F] hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => addToCart(product, selectedSize, selectedColor, quantity)}
                  className="flex items-center justify-center gap-2 py-3.5 px-5 border border-[#14294F] text-[#14294F] text-sm font-semibold hover:bg-[#F2F6FF] disabled:opacity-40 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    addToCart(product, selectedSize, selectedColor, quantity);
                    navigate('/checkout');
                  }}
                  className="py-3.5 px-5 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0] disabled:opacity-40 transition-colors"
                >
                  Buy Now
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={buildProductWhatsAppUrl({
                    product,
                    size: selectedSize,
                    color: selectedColor,
                    quantity,
                    whatsappNumber: siteConfig.whatsappNumber,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-[#14294F] text-white text-xs font-semibold hover:bg-[#2454D6] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Order Inquiry via WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => void toggleWishlist(product.id)}
                  className="flex items-center justify-center gap-2 py-3 px-4 border border-slate-300 text-[#14294F] text-xs font-semibold hover:border-[#2454D6]"
                >
                  <Heart
                    className={`w-4 h-4 ${isWishlisted ? 'fill-[#2454D6] text-[#2454D6]' : ''}`}
                  />
                  {isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-16 pt-12 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-2">
              Client Reviews
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Share your fitting and craftsmanship feedback on this boutique piece.
            </p>

            {user && user.emailVerified ? (
              <form onSubmit={handleReviewSubmit} className="space-y-4 bg-[#F2F6FF] p-5 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Rating
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className="p-1"
                        aria-label={`Rate ${n} stars`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            n <= rating
                              ? 'fill-[#2454D6] text-[#2454D6]'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14294F] mb-1.5">
                    Your Review
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Comment on fabric quality, embroidery, or tailoring fit..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 bg-white focus:outline-none focus:border-[#2454D6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2.5 bg-[#2454D6] text-white text-xs font-semibold hover:bg-[#1B42B0] disabled:opacity-50"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            ) : (
              <div className="bg-[#F2F6FF] p-5 border border-slate-200">
                <p className="text-sm text-[#14294F] mb-3">
                  Sign in with your customer account to leave a verified review.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 bg-[#2454D6] text-white text-xs font-semibold"
                >
                  Sign In with Google
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="border border-slate-200 p-8 text-center text-sm text-slate-500">
                No reviews yet for this piece. Be the first client to share your experience.
              </div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border border-slate-200 p-5 bg-white">
                  <div className="flex items-center justify-between gap-4 mb-2">
                    <div>
                      <span className="text-sm font-semibold text-[#14294F]">
                        {rev.authorName}
                      </span>
                      <span className="text-xs text-slate-400 ml-2">
                        · {formatDateShort(rev.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#2454D6] tabular-nums">
                        {rev.rating} / 5
                      </span>
                      {(isAdmin || (user && user.uid === rev.userId)) && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteReview(rev.id)}
                          aria-label="Delete review"
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-slate-200">
            <h2 className="font-serif text-2xl font-semibold text-[#14294F] mb-6">
              Complementary Boutique Pieces
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
