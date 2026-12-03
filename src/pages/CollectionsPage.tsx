import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { smoothScrollToElement } from '../utils/smoothScroll';

export function CollectionsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, products } = useStore();

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(slug || 'all');
  const [selectedSize, setSelectedSize] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [maxPrice, setMaxPrice] = useState(100000);
  const [onlyNew, setOnlyNew] = useState(slug === 'new-arrivals');
  const [onlyBestSeller, setOnlyBestSeller] = useState(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount'>('featured');

  useEffect(() => {
    setSelectedCategory(slug || 'all');
    setOnlyNew(slug === 'new-arrivals');
  }, [slug]);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setSearchQuery(q);
  }, [searchParams]);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [products]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.colors.forEach((c) => set.add(c)));
    return Array.from(set);
  }, [products]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && selectedCategory !== 'new-arrivals') {
        if (p.categoryId !== selectedCategory && p.categoryName.toLowerCase().replace(/\s+/g, '-') !== selectedCategory) {
          return false;
        }
      }
      if (onlyNew && !p.isNewArrival) return false;
      if (onlyBestSeller && !p.isBestSeller) return false;
      if (onlyDiscounted && p.discountPercent <= 0) return false;
      if (p.discountedPrice > maxPrice) return false;
      if (selectedSize !== 'all' && !p.sizes.includes(selectedSize)) return false;
      if (selectedColor !== 'all' && !p.colors.includes(selectedColor)) return false;
      if (q) {
        const hay = `${p.name} ${p.categoryName} ${p.description} ${p.fabricDetails} ${p.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.discountedPrice - b.discountedPrice);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.discountedPrice - a.discountedPrice);
    if (sortBy === 'discount') return [...list].sort((a, b) => b.discountPercent - a.discountPercent);
    return list;
  }, [
    products,
    selectedCategory,
    onlyNew,
    onlyBestSeller,
    onlyDiscounted,
    maxPrice,
    selectedSize,
    selectedColor,
    searchQuery,
    sortBy,
  ]);

  const clearAllFilters = () => {
    setSearchQuery('');
    setSearchParams({});
    setSelectedCategory('all');
    setSelectedSize('all');
    setSelectedColor('all');
    setMaxPrice(100000);
    setOnlyNew(false);
    setOnlyBestSeller(false);
    setOnlyDiscounted(false);
    setSortBy('featured');
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Page Header */}
      <div className="bg-[#F2F6FF] border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#2454D6] mb-2">
            NAHID FASHION DESIGNER CATALOG
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14294F] mb-3">
            {activeCategoryObj ? activeCategoryObj.name : 'All Designer Collections'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Browse bridal lehengas, tailored raw silk sherwanis, Banarasi sarees, contemporary silhouettes, and bespoke tailoring.'}
          </p>
        </div>
      </div>

      <div id="catalog-results" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 scroll-mt-20">
        {/* Search & Sort Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garments, fabrics, colors..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 bg-white text-[#14294F] focus:outline-none focus:border-[#2454D6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredProducts.length} {filteredProducts.length === 1 ? 'piece' : 'pieces'}
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
              className="px-3.5 py-2.5 text-sm border border-slate-300 bg-white text-[#14294F] focus:outline-none focus:border-[#2454D6]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Highest Discount</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar Filters */}
          <aside className="lg:col-span-3 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#14294F]">
                <SlidersHorizontal className="w-4 h-4 text-[#2454D6]" />
                Filters
              </div>
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-[#2454D6] hover:underline"
              >
                Reset All
              </button>
            </div>

            {/* Category Filter */}
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Category
              </h3>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setOnlyNew(false);
                    smoothScrollToElement('catalog-results', 76);
                  }}
                  className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-[#F2F6FF] text-[#2454D6] font-semibold'
                      : 'text-[#14294F] hover:bg-slate-50'
                  }`}
                >
                  All Collections
                </button>
                {categories
                  .filter((c) => c.isActive)
                  .map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.slug);
                        setOnlyNew(cat.slug === 'new-arrivals');
                        smoothScrollToElement('catalog-results', 76);
                      }}
                      className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                        selectedCategory === cat.slug
                          ? 'bg-[#F2F6FF] text-[#2454D6] font-semibold'
                          : 'text-[#14294F] hover:bg-slate-50'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
              </div>
            </div>

            {/* Highlights */}
            <div className="border-t border-slate-200 pt-5 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Highlights
              </h3>
              <label className="flex items-center gap-2.5 text-sm text-[#14294F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyNew}
                  onChange={(e) => setOnlyNew(e.target.checked)}
                  className="accent-[#2454D6] w-4 h-4"
                />
                New Arrivals
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#14294F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyBestSeller}
                  onChange={(e) => setOnlyBestSeller(e.target.checked)}
                  className="accent-[#2454D6] w-4 h-4"
                />
                Best Sellers
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#14294F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyDiscounted}
                  onChange={(e) => setOnlyDiscounted(e.target.checked)}
                  className="accent-[#2454D6] w-4 h-4"
                />
                Discounted Pieces
              </label>
            </div>

            {/* Max Price */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold uppercase tracking-wider text-slate-500">
                  Max Price
                </span>
                <span className="font-semibold text-[#14294F] tabular-nums">
                  ₹{maxPrice.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={100000}
                step={1000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#2454D6]"
              />
            </div>

            {/* Size Filter */}
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Size
              </h3>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-[#14294F]"
              >
                <option value="all">All Sizes</option>
                {allSizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Color Filter */}
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Color
              </h3>
              <select
                value={selectedColor}
                onChange={(e) => setSelectedColor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 bg-white text-[#14294F]"
              >
                <option value="all">All Colors</option>
                {allColors.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="border border-slate-200 bg-[#F2F6FF] p-12 text-center">
                <X className="w-7 h-7 text-slate-400 mx-auto mb-3" />
                <h2 className="font-serif text-xl font-semibold text-[#14294F] mb-2">
                  No pieces matched your current filters
                </h2>
                <p className="text-sm text-slate-600 mb-6">
                  Try widening your price range, clearing search keywords, or resetting filters.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-6 py-2.5 bg-[#2454D6] text-white text-sm font-semibold hover:bg-[#1B42B0]"
                >
                  Show All Collections
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
