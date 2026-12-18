import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Star, CheckCircle2, Plus, Minus, X } from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { ProductCard } from '../../components/common/ProductCard';
import { HeroBanner } from '../../components/home/HeroBanner';
import { formatPkr } from '../../utils/fabricEngine';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { banners, homeProducts, totalProducts, reviews, settings, loading } = useStorefront();
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(0);
  const [reviewPhoto, setReviewPhoto] = useState<{ url: string; name: string } | null>(null);
  useEffect(() => {
    if (!reviewPhoto) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setReviewPhoto(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviewPhoto]);

  const contactNumber = settings?.whatsapp || settings?.customerService || settings?.phone || '';
  const freeOver = formatPkr(settings?.freeDeliveryThreshold ?? 5000);
  const flatFee = formatPkr(settings?.flatDeliveryCharge ?? 250);

  const faqs = useMemo(
    () => [
      {
        q: 'What is included in one unstitched suit length?',
        a: 'Every unstitched suit from JUTT BROTHERS is a generous 4.5 meters in Bara Arz (54 to 56 inches width) — enough to tailor a complete kurta and shalwar, even for taller gentlemen.',
      },
      {
        q: 'How do I choose between Boski, Cotton and Wash & Wear?',
        a: 'Choose Boski for weddings, Eid and formal events where you want a fluid drape and natural sheen. Choose Cotton for breathable everyday and summer comfort. Choose Wash & Wear for an easy-care, wrinkle-resistant fabric that stays crisp all day.',
      },
      {
        q: 'How long does delivery take in Pakistan?',
        a: `Orders are dispatched within 24–48 hours and usually arrive within 2–3 business days in major cities. Delivery is free on orders of ${freeOver} or more; smaller orders have a flat ${flatFee} delivery charge.`,
      },
      {
        q: 'Do you offer Cash on Delivery (COD)?',
        a: 'Yes. Cash on Delivery is available across Pakistan — simply pay the rider when your parcel arrives. You can also pay by bank transfer.',
      },
      {
        q: 'What is your exchange and return policy?',
        a: `If the colour or texture does not meet your expectations, contact us within 7 days of delivery${
          contactNumber ? ` on ${contactNumber}` : ''
        } with your order number. The fabric must be uncut and in its original packaging.`,
      },
      {
        q: 'How can I track my order?',
        a: 'Use the Track Order page at the top of the website and enter your order number, phone number or email address to see the latest status of your order.',
      },
    ],
    [contactNumber, freeOver, flatFee]
  );

  return (
    <div className="pb-16 sm:pb-20">
      {/* 1. Hero banner */}
      <HeroBanner banners={banners} loading={loading} onNavigate={onNavigate} />

      {/* 2. Product listings (10 products) */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-12 sm:pt-16" aria-labelledby="home-products-title">
        <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8 pb-3 border-b border-[#EEE9DF]">
          <div className="text-left">
            <span className="text-[10px] sm:text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
              Our Fabrics
            </span>
            <h2 id="home-products-title" className="font-serif text-3xl sm:text-4xl text-[#17263D] font-normal mt-1">
              Shop Premium Fabrics
            </h2>
          </div>
          <button
            onClick={() => onNavigate('/shop')}
            className="shrink-0 text-xs sm:text-sm text-[#17263D] hover:text-[#B99A63] font-medium inline-flex items-center gap-1.5 transition-colors font-sans"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-[#EEE9DF] bg-white overflow-hidden animate-pulse flex">
                <div className="w-[42%] sm:w-1/2 aspect-[4/5] bg-[#F1ECE3]" />
                <div className="flex-1 p-4 space-y-2">
                  <div className="h-3 bg-[#F1ECE3] rounded w-1/2" />
                  <div className="h-4 bg-[#F1ECE3] rounded w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : homeProducts.length === 0 ? (
          <p className="text-center text-sm text-[#736B5E] py-16">New products are coming soon.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {homeProducts.slice(0, 10).map((product) => (
              <ProductCard key={product.id} product={product} onNavigate={onNavigate} layout="reference" />
            ))}
          </div>
        )}

        {totalProducts > 0 && (
          <div className="mt-8 sm:mt-10 text-center">
            <button
              onClick={() => onNavigate('/shop')}
              className="btn-navy inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] py-3.5 px-8 font-semibold"
            >
              <span>{totalProducts > homeProducts.length ? `View All ${totalProducts} Products` : 'Visit the Shop'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* 3. Customer reviews (chosen by the admin) */}
      {reviews.length > 0 && (
        <section className="bg-[#F8F5EF] mt-14 sm:mt-20 py-14 sm:py-20 border-y border-[#EEE9DF]" aria-labelledby="home-reviews-title">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2">
              <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">Customer Reviews</span>
              <h2 id="home-reviews-title" className="font-serif text-3xl sm:text-4xl font-bold text-[#17263D]">
                Real Customers. Real Experiences.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {reviews.slice(0, 6).map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white rounded-xl p-5 sm:p-6 shadow-sm border border-[#EEE9DF] text-left flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {rev.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setReviewPhoto({ url: rev.imageUrl, name: rev.userName })}
                        className="block w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#F1ECE3] -mt-1 mb-1"
                        aria-label={`View photo from ${rev.userName}`}
                      >
                        <img
                          src={rev.imageUrl}
                          alt={`Photo shared by ${rev.userName}`}
                          className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    )}
                    <div className="flex items-center gap-1 text-[#B99A63]" aria-label={`${rev.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-4 h-4 ${i < rev.rating ? 'fill-current' : 'opacity-30'}`} />
                      ))}
                    </div>
                    <p className="text-sm text-[#252525] leading-relaxed">“{rev.reviewText}”</p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#EEE9DF] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-serif text-base font-bold text-[#17263D] truncate">{rev.userName}</h3>
                      <span className="text-[11px] text-[#A0988A] block truncate">
                        {[rev.userCity, rev.productName].filter(Boolean).join(' • ') || 'Verified customer'}
                      </span>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviewPhoto && (
        <div
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo from ${reviewPhoto.name}`}
          onClick={() => setReviewPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setReviewPhoto(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
            aria-label="Close photo"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={reviewPhoto.url}
            alt={`Photo shared by ${reviewPhoto.name}`}
            className="max-w-full max-h-[85vh] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* 4. FAQs */}
      <section
        className={`max-w-4xl mx-auto px-4 sm:px-6 ${reviews.length > 0 ? 'mt-14 sm:mt-20' : 'mt-16 sm:mt-24'}`}
        aria-labelledby="home-faq-title"
      >
        <div className="text-center mb-8 sm:mb-10 space-y-1.5">
          <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">Got Questions?</span>
          <h2 id="home-faq-title" className="font-serif text-3xl sm:text-4xl font-bold text-[#17263D]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaqIndex === idx;
            return (
              <div key={idx} className="border border-[#EEE9DF] rounded-xl overflow-hidden bg-white text-left">
                <button
                  onClick={() => setActiveFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-[#F8F5EF]/50 transition-colors"
                >
                  <span className="font-serif text-base sm:text-lg font-bold text-[#17263D]">{faq.q}</span>
                  <span className="w-7 h-7 rounded-full bg-[#F8F5EF] flex items-center justify-center text-[#B99A63] shrink-0">
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 text-sm text-[#736B5E] leading-relaxed border-t border-[#EEE9DF]/60">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
