import React, { useEffect, useState } from 'react';
import { Search, RotateCcw, Sparkles, Grid, List as ListIcon } from 'lucide-react';
import { ProductCard } from '../../components/common/ProductCard';
import { apiRequest } from '../../utils/api';
import type { Product } from '../../types/fabric';

interface ShopPageProps {
  onNavigate: (path: string) => void;
}

const PAGE_SIZE = 20;
const PRICE_OPTIONS = [
  { label: 'Any price', value: '' },
  { label: 'Under Rs. 5,000', value: '0-5000' },
  { label: 'Rs. 5,000 – 10,000', value: '5000-10000' },
  { label: 'Rs. 10,000 – 20,000', value: '10000-20000' },
  { label: 'Over Rs. 20,000', value: '20000-' },
];

export function ShopPage({ onNavigate }: ShopPageProps) {
  const [searchInput, setSearchInput] = useState(() => new URLSearchParams(window.location.search).get('search') || '');
  const [search, setSearch] = useState(searchInput);
  const [sortBy, setSortBy] = useState('display');
  const [priceRange, setPriceRange] = useState('');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Debounce typing in the search box.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ sortBy, page: String(page), limit: String(PAGE_SIZE) });
        if (search) params.set('search', search);
        if (priceRange) {
          const [min, max] = priceRange.split('-');
          if (min) params.set('minPrice', min);
          if (max) params.set('maxPrice', max);
        }
        const data = await apiRequest<{ products: Product[]; total: number; totalPages: number }>(
          `/api/storefront/products?${params.toString()}`
        );
        if (!cancelled) {
          setProducts(data.products || []);
          setTotal(data.total || 0);
          setTotalPages(data.totalPages || 1);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Could not load products.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [search, sortBy, priceRange, page]);

  const hasFilters = Boolean(search || priceRange);
  const reset = () => {
    setSearchInput('');
    setSearch('');
    setPriceRange('');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Page header */}
      <div className="bg-[#17263D] text-white rounded-2xl p-6 sm:p-12 relative overflow-hidden shadow-xl text-left">
        <div className="relative z-10 max-w-2xl space-y-2">
          <span className="text-[10px] sm:text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
            Premium Pakistani Fabrics
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-white">Shop All Fabrics</h1>
          <p className="text-xs sm:text-sm text-[#EEE9DF] leading-relaxed max-w-xl">
            Boski, Cotton, Wash &amp; Wear and more — standard 4.5 meter unstitched suit lengths.
          </p>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-25 hidden md:block">
          <img src="/assets/fabrics/jb_fabric_boski.jpg" alt="" className="w-full h-full object-cover" />
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 sm:p-4 bg-white rounded-xl border border-[#EEE9DF] shadow-sm">
        <div className="relative w-full md:w-80">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="w-full text-sm bg-[#F8F5EF] border border-[#EEE9DF] rounded-md pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#B99A63]"
          />
          <Search className="w-4 h-4 text-[#A0988A] absolute left-3 top-3" />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3">
          <select
            value={priceRange}
            onChange={(e) => {
              setPriceRange(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by price"
            className="bg-[#F8F5EF] border border-[#EEE9DF] rounded-md px-2.5 py-2.5 text-xs sm:text-sm text-[#17263D] focus:outline-none focus:border-[#B99A63] min-w-0"
          >
            {PRICE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            aria-label="Sort products"
            className="bg-[#F8F5EF] border border-[#EEE9DF] rounded-md px-2.5 py-2.5 text-xs sm:text-sm text-[#17263D] focus:outline-none focus:border-[#B99A63] min-w-0"
          >
            <option value="display">Featured</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
          <div className="hidden sm:flex items-center border border-[#EEE9DF] rounded-md overflow-hidden">
            <button
              onClick={() => setLayout('grid')}
              className={`p-2 transition-colors ${layout === 'grid' ? 'bg-[#17263D] text-white' : 'bg-white text-[#736B5E] hover:bg-[#F8F5EF]'}`}
              title="Grid view"
              aria-pressed={layout === 'grid'}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayout('list')}
              className={`p-2 transition-colors ${layout === 'list' ? 'bg-[#17263D] text-white' : 'bg-white text-[#736B5E] hover:bg-[#F8F5EF]'}`}
              title="List view"
              aria-pressed={layout === 'list'}
            >
              <ListIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[#736B5E] -mt-2">
        <span>
          {loading ? 'Loading…' : (
            <>
              Showing <strong className="text-[#17263D]">{products.length}</strong> of{' '}
              <strong className="text-[#17263D]">{total}</strong> products
            </>
          )}
        </span>
        {hasFilters && (
          <button onClick={reset} className="text-[#B99A63] hover:underline inline-flex items-center gap-1 font-semibold">
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        )}
      </div>

      {error ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center text-sm text-red-700">{error}</div>
      ) : loading ? (
        <div className="text-center py-20 text-sm text-[#736B5E] space-y-3">
          <div className="w-8 h-8 mx-auto border-2 border-[#B99A63] border-t-transparent rounded-full animate-spin" />
          <span>Loading products…</span>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#EEE9DF] p-10 sm:p-12 text-center space-y-4">
          <Sparkles className="w-10 h-10 text-[#B99A63] mx-auto" />
          <h3 className="font-serif text-xl font-bold text-[#17263D]">No products found</h3>
          <p className="text-sm text-[#736B5E] max-w-md mx-auto">Try a different search or clear the filters.</p>
          {hasFilters && (
            <button onClick={reset} className="btn-navy text-xs py-2.5 px-5">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5'
              : 'space-y-4'
          }
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onNavigate={onNavigate} layout={layout === 'grid' ? 'reference' : 'list'} />
          ))}
        </div>
      )}

      {totalPages > 1 && !loading && (
        <nav className="flex flex-wrap items-center justify-center gap-2 pt-6 border-t border-[#EEE9DF]" aria-label="Pagination">
          <button
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3 py-2 text-xs font-semibold rounded border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF] disabled:opacity-40"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              onClick={() => {
                setPage(i + 1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-current={page === i + 1 ? 'page' : undefined}
              className={`w-9 h-9 rounded text-xs font-bold transition-colors ${
                page === i + 1 ? 'bg-[#17263D] text-[#B99A63]' : 'border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF]'
              }`}
            >
              {i + 1}
            </button>
          ))}
          <button
            disabled={page >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3 py-2 text-xs font-semibold rounded border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF] disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
