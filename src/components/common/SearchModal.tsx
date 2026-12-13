import React, { useState, useEffect } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { apiRequest } from '../../utils/api';
import type { Product } from '../../types/fabric';
import { formatPkr } from '../../utils/fabricEngine';

interface SearchModalProps {
  onNavigate: (path: string) => void;
}

export function SearchModal({ onNavigate }: SearchModalProps) {
  const { isSearchOpen, setIsSearchOpen } = useStorefront();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiRequest<{ products: Product[] }>(
          `/api/storefront/products?search=${encodeURIComponent(query.trim())}&limit=6`
        );
        setResults(data.products || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-start justify-center pt-20 px-4">
      {/* Backdrop */}
      <div
        onClick={() => setIsSearchOpen(false)}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Search Container */}
      <div className="relative bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl z-10 animate-scaleUp">
        <div className="flex items-center gap-3 pb-4 border-b border-[#EEE9DF]">
          <Search className="w-5 h-5 text-[#B99A63]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search unstitched fabrics (e.g. Boski, Giza Cotton, Karandi, Khaddar)..."
            className="w-full text-sm text-[#17263D] placeholder-[#A0988A] focus:outline-none"
          />
          <button
            onClick={() => setIsSearchOpen(false)}
            className="p-1 rounded-full text-[#736B5E] hover:text-[#17263D] hover:bg-[#F8F5EF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results */}
        <div className="mt-4 max-h-96 overflow-y-auto">
          {loading && <div className="text-center py-6 text-xs text-[#736B5E]">Searching fabric catalog...</div>}

          {!loading && query.length >= 2 && results.length === 0 && (
            <div className="text-center py-8 text-xs text-[#736B5E]">
              No fabrics matching "<strong className="text-[#17263D]">{query}</strong>". Try searching for "Cotton", "Boski", or "Khaddar".
            </div>
          )}

          <div className="space-y-3">
            {results.map((product) => {
              const img = product.images?.[0]?.imageUrl || '';
              return (
                <div
                  key={product.id}
                  onClick={() => {
                    setIsSearchOpen(false);
                    onNavigate(`/product/${product.slug || product.id}`);
                  }}
                  className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F8F5EF] cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={img}
                      alt={product.name}
                      className="w-12 h-14 object-cover rounded border border-[#EEE9DF]"
                    />
                    <div>
                      <div className="font-serif text-sm font-bold text-[#17263D] group-hover:text-[#B99A63] transition-colors">
                        {product.name}
                      </div>
                      <div className="text-xs text-[#736B5E]">
                        {product.fabricType} • SKU: {product.sku}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-serif text-sm font-bold text-[#17263D]">
                      {formatPkr(product.price)}
                    </div>
                    <span className="text-[10px] text-[#B99A63] font-medium flex items-center gap-1 justify-end">
                      View <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick links when empty */}
          {query.length < 2 && (
            <div className="py-4">
              <span className="text-[11px] font-semibold text-[#A0988A] uppercase tracking-wider block mb-2">
                Popular Searches
              </span>
              <div className="flex flex-wrap gap-2">
                {['Pure Boski', 'Giza Cotton', 'Wash & Wear', 'Winter Khaddar', 'Kohinoor Karandi', 'Latha 7000'].map(
                  (term) => (
                    <button
                      key={term}
                      onClick={() => setQuery(term)}
                      className="px-3 py-1 bg-[#F8F5EF] hover:bg-[#17263D] hover:text-white rounded-full text-xs text-[#4A4A4A] transition-colors"
                    >
                      {term}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
