import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  Star,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Award,
  Layers,
  Flame,
  Plus,
  Minus,
  Check,
  Compass,
} from 'lucide-react';
import { useStorefront } from '../../contexts/StorefrontContext';
import { ProductCard } from '../../components/common/ProductCard';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { banners, categories, newArrivals, bestSellers, reviews, settings } = useStorefront();

  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [activeFaqIndex, setActiveFaqIndex] = useState<number | null>(0);
  const [activeSeasonTab, setActiveSeasonTab] = useState<'summer' | 'winter'>('summer');

  // Auto-advance hero slides every 5 seconds
  useEffect(() => {
    const activeCount = (banners || []).filter((banner) => banner.isActive && banner.desktopImageUrl).length;
    if (activeCount <= 1) {
      setCurrentSlideIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % activeCount);
    }, 5000);
    return () => clearInterval(interval);
  }, [banners]);

  // Color Swatch List
  const colorSwatches = [
    { name: 'Pure White', hex: '#FFFFFF', border: true },
    { name: 'Jet Black', hex: '#111111' },
    { name: 'Navy Blue', hex: '#17263D' },
    { name: 'Slate Grey', hex: '#6B7280' },
    { name: 'Natural Beige', hex: '#D2B48C' },
    { name: 'Royal Brown', hex: '#5C4033' },
    { name: 'Deep Maroon', hex: '#631726' },
    { name: 'Olive Green', hex: '#4B5320' },
    { name: 'Sky Blue', hex: '#93C5FD' },
    { name: 'Charcoal', hex: '#2B2B2B' },
  ];

  // 8 Curated FAQs
  const faqs = [
    {
      q: 'What is included in one unstitched suit length?',
      a: 'Every unstitched suit cut from JUTT BROTHERS is a generous 4.5 meters in Bara Arz (54 to 56 inches width). This guarantees ample fabric for even the tallest gentlemen to tailor a complete Kurta and Shalwar or a 2-piece suit with waistcoats, without any fabric shortage. Each suit also includes custom branded buttons and woven collar labels inside a luxury presentation box.',
    },
    {
      q: 'How do I choose between Pure Boski, Egyptian Cotton, and Khaddar?',
      a: 'Choose Pure Boski (8lb or 10lb) for weddings, Eid, and high-formality events where you want fluid drape and regal silk sheen. Choose 100% Giza Egyptian Cotton or Wash & Wear for daily executive and summer comfort. Choose Swati Khaddar or Kohinoor Karandi for cold autumn and winter days when you need natural warmth and rich hand-spun texture.',
    },
    {
      q: 'How long does nationwide delivery take in Pakistan?',
      a: 'Deliveries to major cities (Lahore, Karachi, Islamabad, Rawalpindi, Faisalabad, Multan, Sialkot, Peshawar) typically arrive within 2 to 3 business days via TCS or Leopards Express Courier. Other towns and rural regions take 3 to 4 business days. You will receive an SMS and tracking number immediately upon parcel dispatch.',
    },
    {
      q: 'Do you offer Cash on Delivery (COD)?',
      a: 'Yes! Cash on Delivery is available for all orders across Pakistan with zero extra fee. You simply inspect the courier parcel seal and pay the exact invoice amount in cash to the rider upon delivery. We also accept Visa, Mastercard, JazzCash, and direct bank transfers.',
    },
    {
      q: 'What is your exchange and return policy?',
      a: 'We offer an unconditional 7-day exchange policy. If you receive your unstitched fabric and the color tone or texture does not completely meet your expectations, simply WhatsApp our concierge team at +92 300 8472911 with your order number. As long as the fabric is uncut and in original packaging, we will arrange a replacement or refund.',
    },
    {
      q: 'How should I care for Boski and pure natural silk fabrics?',
      a: 'Pure Boski silk should ideally be dry cleaned to preserve its natural luster and butter-soft drape. If washing at home, hand wash in lukewarm water with mild baby shampoo or silk detergent; never wring or tumble dry. Always iron on the reverse side using medium-low steam setting while slightly damp.',
    },
    {
      q: 'Can I order fabric swatches or inspect samples before bulk purchase?',
      a: 'Yes, we provide swatch sample cards for our premium cotton, boski, and karandi catalogs. You can reach out to our WhatsApp concierge team (+92 300 8472911) to request a sample booklet for your tailor or family event.',
    },
    {
      q: 'Do you ship to overseas Pakistanis in the UK, USA, Canada, and UAE?',
      a: 'Yes! We ship worldwide via DHL Express. International delivery takes 4 to 6 business days. International orders can be paid securely via credit/debit card or bank wire.',
    },
  ];

  // Fabric Guide Items
  const fabricGuides = [
    {
      name: 'Pure Boski (Silk)',
      staple: 'Natural Mulberry Silk',
      season: 'All-Year Formal / Eid',
      drape: 'Fluid, Butter-Soft',
      description: 'The monarch of subcontinental fabrics. Spun from 100% pure silk yarns with traditional butter fall and unmistakable royal prestige.',
    },
    {
      name: 'Giza Egyptian Cotton',
      staple: '100% Long-Staple Cotton',
      season: 'Summer / Spring',
      drape: 'Crisp, Breathable, Cool',
      description: 'Woven on Swiss air-jet looms with liquid ammonia finish. Lightweight, ultra-soft against the skin, and effortlessly cool in 40°C heat.',
    },
    {
      name: 'Swati Khaddar',
      staple: 'Organic Spun Cotton & Wool',
      season: 'Peak Winter',
      drape: 'Heavyweight, Textured',
      description: 'Authentic heritage weave from the valleys of Swat. Hand-loomed texture that insulates against winter winds while breathing naturally.',
    },
    {
      name: 'Kohinoor Karandi',
      staple: 'Raw Silk & Fine Combed Cotton',
      season: 'Autumn / Mild Winter',
      drape: 'Structured Slub Drape',
      description: 'Distinctive horizontal slub yarn texture with a subtle natural sheen. Highly favored by statesmen and corporate executives for formal winter events.',
    },
    {
      name: 'Crisp White Latha',
      staple: '100% Fine Combed Cotton',
      season: 'Spring / Summer',
      drape: 'Sharp, Crisp Fall',
      description: 'The quintessential Friday prayer and traditional Eid attire. Available in soft silk finish or classic starched crisp feel.',
    },
  ];

  const activeBanners = (banners || []).filter((banner) => banner.isActive && banner.desktopImageUrl);
  const activeHeroBanner = activeBanners.length > 0
    ? activeBanners[currentSlideIndex % activeBanners.length]
    : null;

  return (
    <div className="space-y-14 md:space-y-20 pb-20">
      {/* 1. Full-width Homepage Hero */}
      <section className="relative w-full min-h-[520px] sm:min-h-[620px] lg:min-h-[680px] overflow-hidden bg-[#17263D]">
        <picture className="absolute inset-0">
          {activeHeroBanner?.mobileImageUrl && (
            <source media="(max-width: 1023px)" srcSet={activeHeroBanner.mobileImageUrl} />
          )}
          <img
            key={`desktop-${activeHeroBanner?.id || 'default'}`}
            src={activeHeroBanner?.desktopImageUrl || '/assets/fabrics/jb_hero_banner.jpg'}
            alt="JUTT BROTHERS Premium Men's Fabric"
            className="hidden lg:block w-full h-full object-cover banner-slide-left"
            style={{
              objectPosition: activeHeroBanner?.desktopPosition || '50% 50%',
              transform: `scale(${activeHeroBanner?.desktopZoom || 1})`,
            }}
            loading="eager"
          />
        </picture>
        <img
          key={`mobile-${activeHeroBanner?.id || 'default'}`}
          src={activeHeroBanner?.mobileImageUrl || activeHeroBanner?.desktopImageUrl || '/assets/fabrics/jb_hero_banner.jpg'}
          alt=""
          aria-hidden="true"
          className="lg:hidden absolute inset-0 w-full h-full object-cover banner-slide-left"
          style={{
            objectPosition: activeHeroBanner?.mobilePosition || '50% 50%',
            transform: `scale(${activeHeroBanner?.mobileZoom || 1})`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(10, 18, 31, ${Math.min(70, Math.max(0, activeHeroBanner?.overlayOpacity ?? 35)) / 100})` }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 min-h-[520px] sm:min-h-[620px] lg:min-h-[680px] flex items-center">
          <div className="max-w-xl py-12 text-left text-white">
            <span className="text-[11px] sm:text-xs font-sans uppercase font-semibold tracking-[0.26em] text-[#E9D3A3]">
              {activeHeroBanner?.eyebrow || "PREMIUM MEN'S FABRICS"}
            </span>
            <h1 className="mt-5 font-serif text-4xl sm:text-6xl lg:text-7xl font-normal leading-[1.05] text-white whitespace-pre-line">
              {activeHeroBanner?.heading || 'Style with\nPremium Fabrics'}
            </h1>
            <p className="mt-5 max-w-lg text-base sm:text-xl text-white/95 font-sans font-medium leading-relaxed tracking-wide">
              {activeHeroBanner?.subheading || 'Boski • Cotton • Wash & Wear • and More...'}
            </p>
            <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 max-w-2xl gap-px border-y border-white/20 bg-white/20">
              {[
                { icon: Sparkles, label: 'Premium Quality' },
                { icon: ShieldCheck, label: 'Long Lasting Fabric' },
                { icon: Truck, label: 'Ultimate Comfort' },
                { icon: Award, label: 'Trendy Collection' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="min-h-20 px-3 py-4 bg-[#17263D]/50 backdrop-blur-[2px] text-white flex flex-col items-center justify-center text-center">
                  <Icon className="w-5 h-5 mb-2 text-[#E9D3A3]" strokeWidth={1.5} />
                  <span className="text-[10px] sm:text-xs leading-tight">{label}</span>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate(activeHeroBanner?.buttonLink1 || '/shop')}
                className="bg-[#B99A63] hover:bg-[#C9AC78] text-[#17263D] text-xs uppercase tracking-wider py-3.5 px-8 inline-flex items-center gap-2 transition-colors font-bold shadow-sm"
              >
                <span>{activeHeroBanner?.buttonText1 || 'Shop Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {activeHeroBanner?.buttonText2 && (
                <button
                  onClick={() => onNavigate(activeHeroBanner?.buttonLink2 || '/shop')}
                  className="border border-white/80 text-white hover:bg-white hover:text-[#17263D] text-xs uppercase tracking-wider py-3.5 px-8 transition-colors font-semibold"
                >
                  {activeHeroBanner.buttonText2}
                </button>
              )}
            </div>
          </div>
        </div>

        {activeBanners.length > 1 && (
          <div className="absolute z-20 bottom-6 right-6 flex items-center gap-2">
            {activeBanners.map((banner, index) => (
              <button
                key={banner.id}
                onClick={() => setCurrentSlideIndex(index)}
                aria-label={`Show banner ${index + 1}`}
                className={`h-1 transition-all ${index === currentSlideIndex % activeBanners.length ? 'w-10 bg-white' : 'w-6 bg-white/40'}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* 2. Reference 2-Column Category Grid (4 Large Tiles) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Card 1: Cotton */}
          <div
            onClick={() => onNavigate('/shop?category=cotton')}
            className="group relative h-[240px] sm:h-[300px] lg:h-[340px] overflow-hidden cursor-pointer bg-[#F8F5EF]"
          >
            <img
              src={categories.find((category) => category.slug === 'cotton')?.imageUrl || '/assets/fabrics/jb_fabric_cotton.jpg'}
              alt="Cotton Fabric"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
            <div className="absolute bottom-6 left-6 text-left text-white space-y-1">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal leading-tight">
                Cotton
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/90 group-hover:text-white transition-colors font-sans">
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Card 2: Wash & Wear */}
          <div
            onClick={() => onNavigate('/shop?category=wash-and-wear')}
            className="group relative h-[240px] sm:h-[300px] lg:h-[340px] overflow-hidden cursor-pointer bg-[#F8F5EF]"
          >
            <img
              src={categories.find((category) => category.slug === 'wash-and-wear')?.imageUrl || '/assets/fabrics/jb_fabric_washwear.jpg'}
              alt="Wash & Wear Fabric"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
            <div className="absolute bottom-6 left-6 text-left text-white space-y-1">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal leading-tight">
                Wash & Wear
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/90 group-hover:text-white transition-colors font-sans">
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Card 3: Boski */}
          <div
            onClick={() => onNavigate('/shop?category=boski')}
            className="group relative h-[240px] sm:h-[300px] lg:h-[340px] overflow-hidden cursor-pointer bg-[#F8F5EF]"
          >
            <img
              src={categories.find((category) => category.slug === 'boski')?.imageUrl || '/assets/fabrics/jb_fabric_boski.jpg'}
              alt="Boski Silk Fabric"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
            <div className="absolute bottom-6 left-6 text-left text-white space-y-1">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal leading-tight">
                Boski
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/90 group-hover:text-white transition-colors font-sans">
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>

          {/* Card 4: Khaddar */}
          <div
            onClick={() => onNavigate('/shop?category=khaddar')}
            className="group relative h-[240px] sm:h-[300px] lg:h-[340px] overflow-hidden cursor-pointer bg-[#F8F5EF]"
          >
            <img
              src={categories.find((category) => category.slug === 'khaddar')?.imageUrl || '/assets/fabrics/jb_stacked_fabrics.jpg'}
              alt="Khaddar Fabric"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
            <div className="absolute bottom-6 left-6 text-left text-white space-y-1">
              <h3 className="font-serif text-2xl sm:text-3xl font-normal leading-tight">
                Khaddar
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/90 group-hover:text-white transition-colors font-sans">
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. New Arrivals (2-Column Horizontal Split Product Cards matching Reference) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8 pb-3 border-b border-[#EEE9DF]">
          <div className="text-left">
            <h2 className="font-serif text-3xl sm:text-4xl text-[#17263D] font-normal">
              New Arrivals
            </h2>
            <p className="text-xs sm:text-sm text-[#736B5E] mt-1 font-sans">
              Explore our latest collection
            </p>
          </div>
          <button
            onClick={() => onNavigate('/shop?isNewArrival=true')}
            className="text-xs sm:text-sm text-[#17263D] hover:text-[#B99A63] font-medium inline-flex items-center gap-1.5 transition-colors font-sans"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 2 Product Cards per row on desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {newArrivals.slice(0, 4).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onNavigate={onNavigate}
              layout="reference"
            />
          ))}
        </div>
      </section>

      {/* 4. Seasonal Promotional Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-lg border border-[#DDD5CA] bg-[#17263D]">
          <div className="md:col-span-7 relative min-h-[300px] sm:min-h-[380px] bg-[#EAE4DC] overflow-hidden">
            <img
              src={categories.find((category) => category.slug === 'cotton')?.imageUrl || '/uploads/Gemini_Generated_Image_1tmok01tmok01tmo-1797174272065-d2bbc957.jpg'}
              alt="Premium folded JUTT BROTHERS fabrics"
              className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#17263D]/10" />
          </div>

          <div className="md:col-span-5 bg-[#8D7B68] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-center text-left">
            <div className="border-l-2 border-white/60 pl-6 space-y-4">
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal leading-[1.08] text-white">
                Premium Quality <br />
                For Every Season
              </h2>

              <p className="text-sm sm:text-base text-white/90 font-sans tracking-wide pt-1">
                Summer &nbsp;|&nbsp; Winter &nbsp;|&nbsp; All Season
              </p>

              <div className="pt-4">
                <button
                  onClick={() => onNavigate('/shop')}
                  className="border border-white hover:bg-white hover:text-[#17263D] text-white text-xs uppercase tracking-wider py-3 px-8 inline-flex items-center gap-2 transition-colors font-medium"
                >
                  <span>Explore Collections</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Customer Reviews Section ("Real Customers. Real Experiences.") */}
      {reviews.length > 0 && (
        <section className="bg-[#F8F5EF] py-16 sm:py-20 border-y border-[#EEE9DF]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
              <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
                Client Testimonials
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-bold text-[#17263D]">
                Real Customers. Real Experiences.
              </h2>
              <p className="text-xs sm:text-sm text-[#736B5E]">
                Over 10,000+ gentlemen trust JUTT BROTHERS for Eid, weddings, and executive wardrobe.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.slice(0, 3).map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-xl p-6 shadow-sm border border-[#EEE9DF] text-left flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-[#B99A63]">
                      {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <p className="text-xs text-[#252525] leading-relaxed italic">
                      "{rev.reviewText}"
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#EEE9DF] flex items-center justify-between">
                    <div>
                      <h4 className="font-serif text-sm font-bold text-[#17263D]">{rev.userName}</h4>
                      <span className="text-[11px] text-[#A0988A]">{rev.userCity || 'Lahore'} • Verified Buyer</span>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. Frequently Asked Questions (Elyscents Accordion Style) */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10 space-y-1.5">
          <span className="text-xs uppercase font-semibold tracking-[0.25em] text-[#B99A63]">
            Got Questions?
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D]">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#736B5E]">
            Everything you need to know about purchasing and tailoring our unstitched luxury fabrics.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaqIndex === idx;
            return (
              <div
                key={idx}
                className="border border-[#EEE9DF] rounded-xl overflow-hidden bg-white transition-all text-left"
              >
                <button
                  onClick={() => setActiveFaqIndex(isOpen ? null : idx)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-[#F8F5EF]/50 transition-colors"
                >
                  <span className="font-serif text-sm sm:text-base font-bold text-[#17263D] pr-4">
                    {faq.q}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-[#F8F5EF] flex items-center justify-center text-[#B99A63] shrink-0">
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-[#736B5E] leading-relaxed border-t border-[#EEE9DF]/60 pt-3">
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
