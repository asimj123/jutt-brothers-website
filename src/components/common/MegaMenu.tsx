import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { Category, Collection } from '../../types/fabric';

interface MegaMenuProps {
  categories: Category[];
  collections: Collection[];
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export function MegaMenu({
  categories,
  collections,
  isOpen,
  onClose,
  onNavigate,
}: MegaMenuProps) {
  if (!isOpen) return null;

  return (
    <div
      onMouseLeave={onClose}
      className="absolute top-full left-0 w-full bg-white border-b border-[#EEE9DF] shadow-2xl z-40 transition-all duration-300 animate-fadeIn"
    >
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-12 gap-8">
          {/* Column 1: Shop by Fabric Type */}
          <div className="col-span-4 pr-6 border-r border-[#EEE9DF]/70">
            <div className="flex items-center gap-2 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B99A63]" />
              <h4 className="font-serif text-xs uppercase tracking-[0.2em] text-[#17263D] font-bold">
                Shop By Fabric
              </h4>
            </div>
            <ul className="space-y-2.5">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    onClick={() => {
                      onNavigate(`/shop?category=${cat.slug}`);
                      onClose();
                    }}
                    className="group flex items-center justify-between w-full text-left py-1 text-sm text-[#4A4A4A] hover:text-[#17263D] transition-colors"
                  >
                    <span className="font-medium group-hover:translate-x-1 transition-transform">
                      {cat.name}
                    </span>
                    <span className="text-[11px] text-[#A0988A] bg-[#F8F5EF] px-2 py-0.5 rounded-full group-hover:bg-[#17263D] group-hover:text-white transition-colors">
                      {cat.productCount} Suits
                    </span>
                  </button>
                </li>
              ))}
              <li className="pt-2 border-t border-[#EEE9DF]/60">
                <button
                  onClick={() => {
                    onNavigate('/shop');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#B99A63] font-semibold hover:text-[#17263D] transition-colors"
                >
                  View All Fabric Catalog <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: Curated Collections */}
          <div className="col-span-4 pr-6 border-r border-[#EEE9DF]/70">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#B99A63]" />
              <h4 className="font-serif text-xs uppercase tracking-[0.2em] text-[#17263D] font-bold">
                Luxury Collections
              </h4>
            </div>
            <div className="space-y-3">
              {collections.map((col) => (
                <button
                  key={col.id}
                  onClick={() => {
                    onNavigate(`/shop?collection=${col.slug}`);
                    onClose();
                  }}
                  className="group flex items-center gap-3 w-full p-2 rounded-lg hover:bg-[#F8F5EF] transition-all text-left"
                >
                  <img
                    src={col.imageUrl}
                    alt={col.name}
                    className="w-12 h-12 object-cover rounded-md border border-[#EEE9DF] group-hover:border-[#B99A63]/50 transition-colors"
                  />
                  <div>
                    <div className="text-sm font-semibold text-[#17263D] group-hover:text-[#B99A63] transition-colors">
                      {col.name}
                    </div>
                    <div className="text-xs text-[#736B5E] line-clamp-1">
                      {col.description || 'Exclusive handcrafted unstitched fabric'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Column 3: Editorial Feature Card */}
          <div className="col-span-4">
            <div className="relative rounded-xl overflow-hidden bg-[#17263D] text-white p-6 h-full flex flex-col justify-end shadow-lg group">
              <img
                src="/assets/fabrics/jb_fabric_boski.jpg"
                alt="Pure Silk Boski Collection"
                className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17263D] via-[#17263D]/40 to-transparent" />
              <div className="relative z-10">
                <span className="inline-block text-[10px] uppercase tracking-[0.25em] text-[#B99A63] bg-[#B99A63]/20 px-2.5 py-1 rounded-sm border border-[#B99A63]/30 mb-2">
                  Heritage Weave
                </span>
                <h5 className="font-serif text-lg text-white font-bold mb-1">
                  Pure 10-Pound Boski
                </h5>
                <p className="text-xs text-[#EEE9DF] line-clamp-2 mb-4">
                  Spun from natural silkworm filaments for unmatched fall, butter-soft touch, and royal subcontinental prestige.
                </p>
                <button
                  onClick={() => {
                    onNavigate('/shop?category=boski');
                    onClose();
                  }}
                  className="btn-gold text-xs py-2 px-4 shadow-sm"
                >
                  Explore Boski Vault
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
