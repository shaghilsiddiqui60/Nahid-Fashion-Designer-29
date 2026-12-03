import { Heart, MessageCircle, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { formatINR } from '../utils/format';
import { buildProductWhatsAppUrl } from '../utils/whatsapp';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlistIds, siteConfig } = useStore();

  const isWishlisted = wishlistIds.includes(product.id);
  const defaultSize = product.sizes[0] || 'Custom Fit';
  const defaultColor = product.colors[0] || 'Signature';
  const inStock = product.stock > 0;

  const handleBuyNow = () => {
    addToCart(product, defaultSize, defaultColor, 1);
    navigate('/checkout');
  };

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg">
      <div
        onClick={() => navigate(`/product/${product.slug}`)}
        className="relative aspect-[4/5] w-full overflow-hidden bg-[#F2F6FF] cursor-pointer"
      >
        <SmartImage
          src={product.images[0]}
          alt={product.name}
          fallbackTitle={product.name}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-3 right-3 h-10 w-10 rounded-full flex items-center justify-center bg-white/95 border border-slate-200 text-[#14294F] hover:text-[#2454D6] shadow-sm"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-[#2454D6] text-[#2454D6]' : ''}`}
            strokeWidth={1.75}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
          <span className="truncate">{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className={inStock ? 'text-[#14294F] font-medium whitespace-nowrap' : 'text-red-700 font-medium whitespace-nowrap'}>
            {inStock ? 'In Stock' : 'Out of Stock'}
          </span>
        </div>

        <h3
          onClick={() => navigate(`/product/${product.slug}`)}
          className="font-serif text-lg font-semibold text-[#14294F] leading-snug mb-2 cursor-pointer hover:text-[#2454D6] transition-colors line-clamp-2"
        >
          {product.name}
        </h3>

        <div className="flex items-baseline gap-2.5 tabular-nums mb-3">
          <span className="text-base font-semibold text-[#14294F]">
            {formatINR(product.discountedPrice)}
          </span>
          {product.discountPercent > 0 && (
            <>
              <span className="text-xs text-slate-400 line-through">
                {formatINR(product.originalPrice)}
              </span>
              <span className="text-xs font-semibold text-[#2454D6]">
                {product.discountPercent}% off
              </span>
            </>
          )}
        </div>

        <div className="text-xs text-slate-500 space-y-1 mb-4">
          <p className="truncate">
            Sizes: <span className="text-[#14294F]">{product.sizes.join(', ')}</span>
          </p>
          <p className="truncate">
            Colors: <span className="text-[#14294F]">{product.colors.join(', ')}</span>
          </p>
          {product.isSample && (
            <p className="text-[11px] text-slate-400">Sample Boutique Listing</p>
          )}
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => addToCart(product, defaultSize, defaultColor, 1)}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold border border-[#14294F] text-[#14294F] hover:bg-[#F2F6FF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add to Cart
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={handleBuyNow}
            className="px-3 py-2.5 text-xs font-semibold bg-[#2454D6] text-white hover:bg-[#1B42B0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            Buy Now
          </button>
          <a
            href={buildProductWhatsAppUrl({
              product,
              size: defaultSize,
              color: defaultColor,
              quantity: 1,
              whatsappNumber: siteConfig.whatsappNumber,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14294F] bg-[#F2F6FF] border border-slate-200 hover:border-[#2454D6] hover:text-[#2454D6] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Order Inquiry
          </a>
        </div>
      </div>
    </article>
  );
}
