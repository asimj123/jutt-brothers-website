import React, { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  Grid,
  List,
  X,
  Search,
  ChevronDown,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { ProductCard } from '../../components/common/ProductCard';
import { apiRequest } from '../../utils/api';
import type { Product } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';

interface ShopPageProps {
  onNavigate: (path: string) => void;
  initialCategory?: string;
  initialCollection?: string;
}

export function ShopPage({ onNavigate, initialCategory, initialCollection }: ShopPageProps) {
  const { categories, collections } = useStorefront();

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [selectedCollection, setSelectedCollection] = useState<string>(initialCollection || 'all');
  const [selectedFabricType, setSelectedFabricType] = useState<string>('all');
  const [selectedSeason, setSelectedSeason] = useState<string>('all');
  const [selectedOccasion, setSelectedOccasion] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(45000);
  const [sortBy, setSortBy] = useState<string>('newest');
  const [layout, setLayout] = useState<'reference' | 'grid' | 'list'>('reference');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // Products and Pagination
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [isNewArrivalOnly, setIsNewArrivalOnly] = useState(false);
  const [isBestsellerOnly, setIsBestsellerOnly] = useState(false);

  // Sync query parameters if URL or props changed
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlCategory = searchParams.get('category');
    const urlCollection = searchParams.get('collection');
    const urlSearch = searchParams.get('search');
    const urlNewArrival = searchParams.get('isNewArrival') === 'true';
    const urlBestseller = searchParams.get('isBestseller') === 'true';

    if (urlCategory) setSelectedCategory(urlCategory);
    else if (initialCategory) setSelectedCategory(initialCategory);

    if (urlCollection) setSelectedCollection(urlCollection);
    else if (initialCollection) setSelectedCollection(initialCollection);

    if (urlSearch) setSearchQuery(urlSearch);
    if (urlNewArrival) setIsNewArrivalOnly(true);
    if (urlBestseller) setIsBestsellerOnly(true);
  }, [initialCategory, initialCollection]);

  // Load products from API based on active filters
  useEffect(() => {
    let isCancelled = false;
    const fetchCatalog = async () => {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams();
        if (selectedCategory && selectedCategory !== 'all') {
          queryParams.set('category', selectedCategory);
        }
        if (selectedCollection && selectedCollection !== 'all') {
          queryParams.set('collection', selectedCollection);
        }
        if (selectedFabricType && selectedFabricType !== 'all') {
          queryParams.set('fabricType', selectedFabricType);
        }
        if (selectedSeason && selectedSeason !== 'all') {
          queryParams.set('season', selectedSeason);
        }
        if (selectedOccasion && selectedOccasion !== 'all') {
          queryParams.set('occasion', selectedOccasion);
        }
        if (searchQuery.trim()) {
          queryParams.set('search', searchQuery.trim());
        }
        if (isNewArrivalOnly) {
          queryParams.set('isNewArrival', 'true');
        }
        if (isBestsellerOnly) {
          queryParams.set('isBestseller', 'true');
        }
        if (minPrice > 0) {
          queryParams.set('minPrice', String(minPrice));
        }
        if (maxPrice < 45000) {
          queryParams.set('maxPrice', String(maxPrice));
        }
        queryParams.set('sortBy', sortBy);
        queryParams.set('page', String(page));
        queryParams.set('limit', '16');

        const data = await apiRequest<{
          products: Product[];
          total: number;
          page: number;
          totalPages: number;
        }>(`/api/storefront/products?${queryParams.toString()}`);

        if (!isCancelled) {
          setProducts(data.products || []);
          setTotal(data.total || 0);
          setTotalPages(data.totalPages || 1);
        }
      } catch (err) {
        console.error('Failed to load shop catalog:', err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    fetchCatalog();
    return () => {
      isCancelled = true;
    };
  }, [
    selectedCategory,
    selectedCollection,
    selectedFabricType,
    selectedSeason,
    selectedOccasion,
    searchQuery,
    minPrice,
    maxPrice,
    sortBy,
    page,
  ]);

  const clearAllFilters = () => {
    setSelectedCategory('all');
    setSelectedCollection('all');
    setSelectedFabricType('all');
    setSelectedSeason('all');
    setSelectedOccasion('all');
    setSearchQuery('');
    setMinPrice(0);
    setMaxPrice(45000);
    setPage(1);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedCollection !== 'all' ||
    selectedFabricType !== 'all' ||
    selectedSeason !== 'all' ||
    selectedOccasion !== 'all' ||
    searchQuery.trim() !== '' ||
    minPrice > 0 ||
    maxPrice < 45000;

  const fabricTypesList = [
    'Pure Boski Silk',
    'Premium Cotton',
    'Wash & Wear',
    'Luxury Karandi',
    'Heritage Khaddar',
    'Classic Latha',
    'Blended Fabric',
    'Tropical Wool Suiting',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#17263D] text-white rounded-2xl p-8 sm:p-12 relative overflow-hidden shadow-xl text-left">
        <div className="relative z-10 max-w-2xl space-y-2">
          <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
            Unstitched Men's Fabric Catalog
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-white">
            The Master Weaves
          </h1>
          <p className="text-xs sm:text-sm text-[#EEE9DF] leading-relaxed max-w-xl">
            Explore 100% natural fibers, standard 4.5 meters unstitched cuts, and Bara Arz 54-56" widths crafted for royal subcontinental tailoring.
          </p>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-20 hidden md:block">
          <img
            src="/assets/fabrics/jb_stacked_fabrics.jpg"
            alt="Fabric loom"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Control Bar: Filters toggle, Active pills, Sort & Grid layout */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-white rounded-xl border border-[#EEE9DF] shadow-sm">
        {/* Left: Mobile filter button & Results count */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsFilterDrawerOpen(true)}
            className="lg:hidden btn-navy text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          <span className="text-xs text-[#736B5E]">
            Showing <strong className="text-[#17263D]">{products.length}</strong> of <strong className="text-[#17263D]">{total}</strong> luxury suits
          </span>

          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="text-xs text-[#B99A63] hover:underline flex items-center gap-1 font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Right: Search in catalog, Sorting, and Grid layout switcher */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search box */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by keyword..."
              className="text-xs bg-[#F8F5EF] border border-[#EEE9DF] rounded-md pl-7 pr-3 py-1.5 w-44 focus:outline-none focus:border-[#B99A63]"
            />
            <Search className="w-3.5 h-3.5 text-[#A0988A] absolute left-2 top-2.5" />
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1.5 text-xs text-[#736B5E]">
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#F8F5EF] border border-[#EEE9DF] rounded-md px-2.5 py-1.5 text-xs text-[#17263D] font-medium focus:outline-none focus:border-[#B99A63]"
            >
              <option value="newest">Newest Arrivals</option>
              <option value="bestseller">Best Selling</option>
              <option value="popularity">Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          {/* View switcher */}
          <div className="hidden sm:flex items-center border border-[#EEE9DF] rounded-md overflow-hidden">
            <button
              onClick={() => setLayout('reference')}
              className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                layout === 'reference' ? 'bg-[#17263D] text-white' : 'bg-white text-[#736B5E] hover:bg-[#F8F5EF]'
              }`}
              title="2-Column Split Cards (Reference Design)"
            >
              2 Col
            </button>
            <button
              onClick={() => setLayout('grid')}
              className={`p-1.5 transition-colors ${
                layout === 'grid' ? 'bg-[#17263D] text-white' : 'bg-white text-[#736B5E] hover:bg-[#F8F5EF]'
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayout('list')}
              className={`p-1.5 transition-colors ${
                layout === 'list' ? 'bg-[#17263D] text-white' : 'bg-white text-[#736B5E] hover:bg-[#F8F5EF]'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Sidebar Filters + Products Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block space-y-6 text-left">
          {/* Categories */}
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm space-y-3">
            <h4 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-[#17263D]">
              Categories
            </h4>
            <div className="space-y-1 text-xs">
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setPage(1);
                }}
                className={`w-full text-left py-1.5 px-2 rounded-md transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#17263D] text-white font-semibold'
                    : 'text-[#4A4A4A] hover:bg-[#F8F5EF]'
                }`}
              >
                All Fabrics ({total})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setPage(1);
                  }}
                  className={`w-full flex items-center justify-between py-1.5 px-2 rounded-md transition-colors ${
                    selectedCategory === cat.slug
                      ? 'bg-[#17263D] text-white font-semibold'
                      : 'text-[#4A4A4A] hover:bg-[#F8F5EF]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${selectedCategory === cat.slug ? 'bg-white/20' : 'bg-[#F8F5EF]'}`}>
                    {cat.productCount}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Fabric Type */}
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm space-y-3">
            <h4 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-[#17263D]">
              Fabric Weave & Yarn
            </h4>
            <div className="space-y-1.5 text-xs">
              {['all', ...fabricTypesList].map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer text-[#4A4A4A] hover:text-[#17263D]">
                  <input
                    type="radio"
                    name="fabricType"
                    checked={selectedFabricType === type}
                    onChange={() => {
                      setSelectedFabricType(type);
                      setPage(1);
                    }}
                    className="accent-[#B99A63]"
                  />
                  <span>{type === 'all' ? 'All Weaves' : type}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Season & Occasion */}
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm space-y-4">
            <div>
              <h4 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-[#17263D] mb-2">
                Season
              </h4>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {['all', 'Summer', 'Winter', 'All Season'].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSelectedSeason(s);
                      setPage(1);
                    }}
                    className={`py-1 px-2 text-center rounded border transition-colors ${
                      selectedSeason === s
                        ? 'bg-[#17263D] text-white border-[#17263D]'
                        : 'border-[#EEE9DF] text-[#4A4A4A] hover:bg-[#F8F5EF]'
                    }`}
                  >
                    {s === 'all' ? 'Any' : s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-[#17263D] mb-2">
                Occasion
              </h4>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {['all', 'Everyday Luxury', 'Executive Formal', 'Royal Festive / Eid', 'Wedding & Sherwani'].map((occ) => (
                  <button
                    key={occ}
                    onClick={() => {
                      setSelectedOccasion(occ);
                      setPage(1);
                    }}
                    className={`py-1 px-2 text-center rounded border transition-colors text-[11px] ${
                      selectedOccasion === occ
                        ? 'bg-[#17263D] text-white border-[#17263D]'
                        : 'border-[#EEE9DF] text-[#4A4A4A] hover:bg-[#F8F5EF]'
                    }`}
                  >
                    {occ === 'all' ? 'Any' : occ}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Price Range Slider */}
          <div className="bg-white rounded-xl border border-[#EEE9DF] p-5 shadow-sm space-y-3">
            <h4 className="font-serif text-xs font-bold uppercase tracking-[0.2em] text-[#17263D]">
              Price (PKR)
            </h4>
            <div className="space-y-2">
              <input
                type="range"
                min="0"
                max="45000"
                step="500"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(Number(e.target.value));
                  setPage(1);
                }}
                className="w-full accent-[#B99A63]"
              />
              <div className="flex items-center justify-between text-xs text-[#736B5E]">
                <span>Rs. 0</span>
                <span className="font-bold text-[#17263D]">{formatPkr(maxPrice)}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Product Grid Area */}
        <div className="lg:col-span-3 space-y-8">
          {loading ? (
            <div className="text-center py-20 text-sm text-[#736B5E] space-y-3">
              <div className="w-8 h-8 mx-auto border-2 border-[#B99A63] border-t-transparent rounded-full animate-spin" />
              <span>Weaving fabric catalog...</span>
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#EEE9DF] p-12 text-center space-y-4">
              <Sparkles className="w-10 h-10 text-[#B99A63] mx-auto" />
              <h3 className="font-serif text-xl font-bold text-[#17263D]">No Matching Fabrics Found</h3>
              <p className="text-xs text-[#736B5E] max-w-md mx-auto">
                No fabrics matched your exact filter combination. Try clearing some filters or searching for another fabric weave.
              </p>
              <button onClick={clearAllFilters} className="btn-navy text-xs py-2 px-5">
                Reset All Filters
              </button>
            </div>
          ) : (
            <div
              className={
                layout === 'reference'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
                  : layout === 'grid'
                  ? 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6'
                  : 'space-y-4'
              }
            >
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onNavigate={onNavigate}
                  layout={layout}
                />
              ))}
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6 border-t border-[#EEE9DF]">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF] disabled:opacity-40"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i + 1)}
                  className={`w-8 h-8 rounded text-xs font-bold transition-colors ${
                    page === i + 1
                      ? 'bg-[#17263D] text-[#B99A63]'
                      : 'border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF]'
                  }`}
                >
                  {i + 1}
                </button>
              ))}

              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-[#EEE9DF] text-[#17263D] hover:bg-[#F8F5EF] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div
            onClick={() => setIsFilterDrawerOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 max-w-full flex pr-10">
            <div className="w-screen max-w-xs bg-white shadow-2xl p-6 overflow-y-auto space-y-6 text-left">
              <div className="flex items-center justify-between pb-4 border-b border-[#EEE9DF]">
                <h3 className="font-serif text-base font-bold text-[#17263D]">Refine Catalog</h3>
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="p-1 rounded-full text-[#736B5E]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Filter sections */}
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="font-bold text-[#17263D] mb-2 uppercase tracking-wider">Categories</h4>
                  <div className="space-y-1">
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className={`block w-full text-left py-1 ${selectedCategory === 'all' ? 'text-[#B99A63] font-bold' : ''}`}
                    >
                      All Fabrics
                    </button>
                    {categories.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCategory(c.slug)}
                        className={`block w-full text-left py-1 ${selectedCategory === c.slug ? 'text-[#B99A63] font-bold' : ''}`}
                      >
                        {c.name} ({c.productCount})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EEE9DF]">
                  <h4 className="font-bold text-[#17263D] mb-2 uppercase tracking-wider">Season</h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {['all', 'Summer', 'Winter', 'All Season'].map((s) => (
                      <button
                        key={s}
                        onClick={() => setSelectedSeason(s)}
                        className={`py-1 px-2 text-center rounded border ${
                          selectedSeason === s ? 'bg-[#17263D] text-white' : 'border-[#EEE9DF]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EEE9DF]">
                  <h4 className="font-bold text-[#17263D] mb-2 uppercase tracking-wider">Max Price</h4>
                  <input
                    type="range"
                    min="0"
                    max="45000"
                    step="1000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-[#B99A63]"
                  />
                  <div className="text-right font-bold text-[#17263D] mt-1">{formatPkr(maxPrice)}</div>
                </div>
              </div>

              <div className="pt-6 border-t border-[#EEE9DF] space-y-2">
                <button
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="w-full btn-gold text-xs py-2.5 font-bold uppercase tracking-wider"
                >
                  Apply Filters
                </button>
                <button
                  onClick={clearAllFilters}
                  className="w-full text-center text-xs text-[#736B5E] py-1"
                >
                  Reset All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
