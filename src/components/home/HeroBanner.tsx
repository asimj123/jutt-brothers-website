import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Award, ShieldCheck, Feather, Gem, Sparkles, type LucideIcon } from 'lucide-react';
import type { HomepageBanner } from '../../types/fabric';

const FEATURE_ICONS: LucideIcon[] = [Award, ShieldCheck, Feather, Gem, Sparkles, Award];
const SLIDE_INTERVAL_MS = 5000;
const SLIDE_DURATION_MS = 1200;

const FALLBACK: HomepageBanner = {
  id: 0,
  eyebrow: 'PREMIUM PAKISTANI FABRICS',
  heading: 'Style with\nPremium Fabrics',
  subheading: 'Boski • Cotton • Wash & Wear • and More...',
  features: ['Premium Quality', 'Long Lasting Fabric', 'Ultimate Comfort', 'Trendy Collection'],
  buttonText1: 'Shop Now',
  buttonLink1: '/shop',
  buttonText2: '',
  buttonLink2: '',
  desktopImageUrl: '/assets/hero/jb-hero-model.jpg',
  mobileImageUrl: '/assets/hero/jb-hero-model.jpg',
  badgeText: '',
  desktopPosition: '50% 50%',
  mobilePosition: '72% 50%',
  overlayOpacity: 15,
  isPrimary: true,
  sortOrder: 0,
  isActive: true,
};

interface HeroBannerProps {
  banners: HomepageBanner[];
  loading?: boolean;
  onNavigate: (path: string) => void;
}

/** The banner's text, features and buttons. */
function HeroText({
  banner,
  onNavigate,
  preview = false,
  visibility = 'flex',
}: {
  banner: HomepageBanner;
  onNavigate?: (path: string) => void;
  preview?: boolean;
  /** Display classes, e.g. "hidden md:flex" to hide the text on phones. */
  visibility?: string;
}) {
  const lines = (banner.heading || '').split('\n').filter((l) => l.trim());
  const lastLine = lines.length > 1 ? lines.pop() : null;
  const features = (banner.features || []).filter(Boolean);
  const go = (link: string) => onNavigate?.(link || '/shop');

  return (
    <div
      className={`relative z-10 h-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 ${visibility} ${
        preview ? 'items-center' : 'items-center pb-8 md:pb-16'
      }`}
    >
      <div className={`w-full ${preview ? 'max-w-[54%]' : 'max-w-[64%] sm:max-w-[60%] md:max-w-none lg:max-w-[560px]'} text-left text-white`}>
        {banner.eyebrow && (
          <div className="flex items-center gap-3">
            <span className="hero-gold-rule h-px w-8 sm:w-12 shrink-0" />
            <span className="text-[9px] tracking-[0.2em] whitespace-nowrap md:whitespace-normal sm:text-xs sm:tracking-[0.3em] font-sans uppercase font-semibold text-[#D9BC84]">
              {banner.eyebrow}
            </span>
          </div>
        )}

        {(lines.length > 0 || lastLine) && (
          <h1
            className={`mt-4 sm:mt-5 font-serif font-normal leading-[1.02] text-white ${
              preview ? 'text-4xl' : 'text-[2.3rem] whitespace-nowrap sm:text-6xl lg:text-7xl md:whitespace-normal'
            }`}
          >
            {lines.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
            {lastLine && <span className="block italic text-[#D9BC84]">{lastLine}</span>}
          </h1>
        )}

        {banner.subheading && (
          <p
            className={`mt-4 sm:mt-5 text-white/90 font-sans ${
              preview ? 'text-sm tracking-[0.08em]' : 'text-[12.5px] tracking-normal whitespace-nowrap sm:text-lg sm:tracking-[0.08em] md:whitespace-normal'
            }`}
          >
            {banner.subheading}
          </p>
        )}

        {features.length > 0 && (
          <ul
            className={`grid grid-cols-2 ${
              preview ? 'mt-5 gap-x-4 gap-y-3 grid-cols-4 max-w-full' : 'mt-7 gap-y-5 max-w-[15rem] md:gap-x-4 md:gap-y-3 md:grid-cols-4 md:max-w-xl'
            }`}
          >
            {features.map((label, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <li
                  key={`${label}-${i}`}
                  className={`flex items-center ${
                    preview
                      ? 'gap-2.5 flex-col text-center'
                      : 'flex-col text-center gap-2 px-2 even:border-l even:border-[#B99A63]/70 md:flex-row md:text-left md:gap-2.5 md:px-0 md:even:border-l-0'
                  }`}
                >
                  <span className="w-11 h-11 rounded-full border border-[#B99A63]/70 flex items-center justify-center shrink-0 bg-black/15">
                    <Icon className="w-5 h-5 text-[#D9BC84]" strokeWidth={1.5} />
                  </span>
                  <span className="text-[12px] sm:text-xs leading-tight text-white/90 tracking-wide">{label}</span>
                </li>
              );
            })}
          </ul>
        )}

        {(banner.buttonText1 || banner.buttonText2) && (
          <div className="mt-8 flex flex-wrap gap-3">
            {banner.buttonText1 && (
              <button
                type="button"
                onClick={() => go(banner.buttonLink1)}
                className={`bg-[#B99A63] hover:bg-[#C9AC78] text-[#17263D] uppercase tracking-[0.16em] inline-flex items-center gap-2 whitespace-nowrap transition-colors font-bold shadow-lg ${
                  preview ? 'text-xs py-3.5 px-7' : 'text-sm py-4 px-10 rounded-full md:rounded-none md:py-3.5 md:px-9'
                }`}
              >
                <span>{banner.buttonText1}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {banner.buttonText2 && (
              <button
                type="button"
                onClick={() => go(banner.buttonLink2)}
                className="border border-white/70 text-white hover:bg-white hover:text-[#17263D] text-xs sm:text-sm uppercase tracking-[0.16em] py-3.5 px-7 transition-colors font-semibold"
              >
                {banner.buttonText2}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** One hero slide: background photograph + real, editable text. */
export function HeroSlide({
  banner,
  onNavigate,
  eager,
  preview = false,
  mobileText = true,
}: {
  banner: HomepageBanner;
  onNavigate?: (path: string) => void;
  eager?: boolean;
  /** Renders the desktop layout at any width (used in the admin preview). */
  preview?: boolean;
  /** False when the slider shows one fixed text block above all slides instead. */
  mobileText?: boolean;
}) {

  return (
    <div className="hero-slide bg-[#0E1626]">
      <picture>
        {!preview && banner.mobileImageUrl && <source media="(max-width: 767px)" srcSet={banner.mobileImageUrl} />}
        <img
          src={banner.desktopImageUrl || FALLBACK.desktopImageUrl}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover ${preview ? '' : 'hero-img'}`}
          style={
            {
              '--pos-desktop': banner.desktopPosition || '50% 50%',
              '--pos-mobile': banner.mobilePosition || '72% 50%',
              objectPosition: preview ? banner.desktopPosition || '50% 50%' : undefined,
            } as React.CSSProperties
          }
          // Every slide loads up front so the next banner is ready before it slides in.
          loading={preview ? 'lazy' : 'eager'}
          decoding="async"
          fetchPriority={eager ? 'high' : 'auto'}
          draggable={false}
        />
      </picture>

      {/* No overlay: the banner photo is shown exactly as uploaded. */}

      <HeroText banner={banner} onNavigate={onNavigate} preview={preview} visibility={mobileText ? 'flex' : 'hidden'} />
    </div>
  );
}

/** Waits until a slide's photo is downloaded and decoded, so it never paints mid-slide. */
function decodeSlideImage(layer: HTMLDivElement | null): Promise<void> {
  const img = layer?.querySelector('img');
  if (!img) return Promise.resolve();
  const ready = img.complete ? Promise.resolve() : new Promise<void>((res) => {
    img.addEventListener('load', () => res(), { once: true });
    img.addEventListener('error', () => res(), { once: true });
  });
  return ready
    .then(() => (img.decode ? img.decode().catch(() => undefined) : undefined))
    .then(() => undefined);
}

/**
 * Homepage hero. One banner → static. Several → slide right-to-left every 5 seconds in a
 * continuous loop. Only the outgoing and incoming banners move (each on its own GPU layer),
 * and the incoming photo is decoded before the move starts, so the glide stays smooth.
 */
export function HeroBanner({ banners, loading, onNavigate }: HeroBannerProps) {
  const slides = banners.filter((b) => b.isActive && b.desktopImageUrl);
  const list = slides.length > 0 ? slides : loading ? [] : [FALLBACK];
  const count = list.length;
  const multi = count > 1;

  const [current, setCurrent] = useState(0);
  const [incoming, setIncoming] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const layers = useRef<Array<HTMLDivElement | null>>([]);
  const busy = useRef(false);
  const finishTimer = useRef<number | null>(null);
  const lastStart = useRef(performance.now());

  const listKey = list.map((b) => b.id).join(',');
  useEffect(() => {
    busy.current = false;
    lastStart.current = performance.now();
    setCurrent(0);
    setIncoming(null);
    setMoving(false);
  }, [listKey]);

  const finish = useCallback((target: number) => {
    if (finishTimer.current) window.clearTimeout(finishTimer.current);
    finishTimer.current = null;
    setCurrent(target);
    setIncoming(null);
    setMoving(false);
    busy.current = false;
  }, []);

  const goTo = useCallback(
    async (target: number) => {
      if (busy.current || target === current || count < 2) return;
      busy.current = true;
      setIncoming(target); // parks the next banner just off the right edge
      await decodeSlideImage(layers.current[target]);
      // Two frames so the parked position is painted before the move starts.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          setMoving(true);
          // Fallback in case transitionend is skipped (e.g. background tab).
          finishTimer.current = window.setTimeout(() => finish(target), SLIDE_DURATION_MS + 150);
        })
      );
    },
    [current, count, finish]
  );

  // A new banner starts sliding in every 5 seconds, measured from the start of the last slide.
  useEffect(() => {
    if (!multi || paused || incoming !== null) return;
    const wait = Math.max(300, SLIDE_INTERVAL_MS - (performance.now() - lastStart.current));
    const id = window.setTimeout(() => {
      lastStart.current = performance.now();
      goTo((current + 1) % count);
    }, wait);
    return () => window.clearTimeout(id);
  }, [multi, paused, incoming, current, count, goTo]);

  useEffect(() => () => {
    if (finishTimer.current) window.clearTimeout(finishTimer.current);
  }, []);

  // Pre-decode every banner photo once so the first pass through the loop is smooth too.
  useEffect(() => {
    layers.current.forEach((layer) => decodeSlideImage(layer));
  }, [listKey]);

  return (
    <section
      className="relative w-full h-[620px] sm:h-[640px] md:h-[600px] lg:h-[680px] overflow-hidden bg-[#0E1626]"
      aria-roledescription={multi ? 'carousel' : undefined}
      aria-label="Featured collection"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {list.map((banner, i) => {
        const isCurrent = i === current;
        const isIncoming = i === incoming;
        let transform = 'translate3d(100%, 0, 0)';
        if (isCurrent) transform = moving ? 'translate3d(-100%, 0, 0)' : 'translate3d(0, 0, 0)';
        if (isIncoming) transform = moving ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)';
        const visible = isCurrent || isIncoming;
        return (
          <div
            key={`${banner.id}-${i}`}
            ref={(el) => {
              layers.current[i] = el;
            }}
            className={`hero-layer ${moving && visible ? 'is-moving' : ''}`}
            style={{ transform, visibility: visible ? 'visible' : 'hidden', zIndex: isIncoming ? 2 : isCurrent ? 1 : 0 }}
            aria-hidden={!isCurrent}
            onTransitionEnd={(e) => {
              if (isIncoming && e.target === e.currentTarget && e.propertyName === 'transform') finish(i);
            }}
          >
            <HeroSlide banner={banner} onNavigate={onNavigate} eager={i === 0} mobileText={!multi} />
          </div>
        );
      })}

      {/* The text stays still on every screen size while only the photos slide underneath. */}
      {multi && (
        <div className="absolute inset-0 z-[3] pointer-events-none [&_button]:pointer-events-auto">
          <HeroText banner={list[0]} onNavigate={onNavigate} />
        </div>
      )}

      {multi && (
        <div className="absolute z-20 bottom-5 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-8 flex items-center gap-2">
          {list.map((banner, i) => {
            const active = (incoming ?? current) === i;
            return (
              <button
                key={banner.id}
                onClick={() => goTo(i)}
                aria-label={`Show banner ${i + 1}`}
                aria-current={active}
                className={`h-1 rounded-full transition-all duration-500 ${active ? 'w-10 bg-[#D9BC84]' : 'w-5 bg-white/45 hover:bg-white/70'}`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
