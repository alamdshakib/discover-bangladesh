import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudSun,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Navigation,
  Route,
  Wind,
  X,
} from 'lucide-react';
import { CHAPTERS } from '@data';
import { useBangladeshTime, useLiveWeather, useMediaQuery, useScrollLock, useShowcase } from '@hooks';
import { gsap, MEDIA } from '@animations';
import {
  formatCoordinates,
  getCommonsPage,
  getImageSrc,
  getMapsUrl,
  getSeasonReason,
  getSeasonWindow,
  getSpotImages,
  handleImageFallback,
} from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { MetaPill } from '../ui/MetaPill.jsx';
import { WeatherConditionIcon } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';
import { GoldenHourArc } from '../GoldenHourArc.jsx';
import { ArchivalStamp } from '../ArchivalStamp.jsx';
import { MagneticWrap } from '../MagneticWrap.jsx';

const chapterByCategory = Object.fromEntries(CHAPTERS.map((c) => [c.category, c]));
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

// [Graphic #8] Regional 4-tone art-book pigment swatches per chapter
const CHAPTER_SWATCHES = {
  Hills: [
    { name: 'Mist Ivory', hex: '#EDE9DF' },
    { name: 'Ridge Moss', hex: '#2D5A3D' },
    { name: 'Tea Leaf', hex: '#4C8C64' },
    { name: 'Slate Stone', hex: '#3A4540' },
  ],
  Sea: [
    { name: 'Surf Foam', hex: '#E6ECEF' },
    { name: 'Bay Teal', hex: '#1D5B6E' },
    { name: 'Estuary', hex: '#4A98B0' },
    { name: 'Drift Sand', hex: '#C7B89C' },
  ],
  Forest: [
    { name: 'Canopy Mist', hex: '#DFE6DF' },
    { name: 'Mangrove', hex: '#1E4D3B' },
    { name: 'River Fern', hex: '#3F876B' },
    { name: 'Tidal Silt', hex: '#635C4F' },
  ],
  Heritage: [
    { name: 'Lime Plaster', hex: '#EFE5D6' },
    { name: 'Terracotta', hex: '#A84B31' },
    { name: 'Kiln Clay', hex: '#D47256' },
    { name: 'Aged Brass', hex: '#8F7A52' },
  ],
};

/**
 * Swipeable & button-driven photo gallery with directional slide + circular iris mask reveal.
 */
function DetailGallery({ spot }) {
  const { lightbox, openLightbox } = useShowcase();
  const images = getSpotImages(spot);
  const [index, setIndex] = useState(0);
  const stripRef = useRef(null);
  const indexRef = useRef(0);
  const lightboxOpenRef = useRef(Boolean(lightbox));

  useEffect(() => {
    lightboxOpenRef.current = Boolean(lightbox);
  }, [lightbox]);

  const goTo = useCallback(
    (i) => {
      const strip = stripRef.current;
      if (!strip) return;
      const prev = indexRef.current;
      const next = (i + images.length) % images.length;
      if (next === prev) return;

      const dir = i >= prev ? 1 : -1;
      indexRef.current = next;
      setIndex(next);

      const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
      if (reduce) {
        strip.scrollTo({ left: next * strip.clientWidth, behavior: 'auto' });
        return;
      }

      // Snap strip immediately to target slide and unveil with directional slide + circular iris mask
      strip.scrollTo({ left: next * strip.clientWidth, behavior: 'auto' });
      const slideStage = strip.querySelector(`[data-gallery-stage="${next}"]`);
      if (slideStage) {
        gsap.fromTo(
          slideStage,
          {
            clipPath: 'circle(14% at 50% 50%)',
            x: dir * 32,
            scale: 1.07,
          },
          {
            clipPath: 'circle(100% at 50% 50%)',
            x: 0,
            scale: 1,
            duration: 0.58,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'clipPath,transform',
          }
        );
      }
    },
    [images.length]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (lightboxOpenRef.current) return;
      if (e.key === 'ArrowRight') goTo(indexRef.current + 1);
      if (e.key === 'ArrowLeft') goTo(indexRef.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  const credit = getCommonsPage(images[index]);

  return (
    <div className="relative h-[44svh] shrink-0 overflow-hidden bg-ink sm:h-[50svh] lg:h-full lg:w-[56%]">
      <div
        ref={stripRef}
        data-cursor="DRAG"
        onScroll={(e) => {
          const el = e.currentTarget;
          const nextIdx = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
          indexRef.current = nextIdx;
          setIndex(nextIdx);
        }}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        aria-roledescription="carousel"
        aria-label={`${spot.name} photo gallery`}
      >
        {images.map((url, i) => (
          <div
            key={url}
            className="relative h-full w-full shrink-0 snap-center overflow-hidden bg-ink"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${images.length}`}
          >
            <div data-gallery-stage={i} className="h-full w-full will-change-transform">
              <button
                type="button"
                data-cursor="DRAG"
                data-detail-open-lightbox
                onClick={() => openLightbox(spot.id, i)}
                aria-label={`Open ${spot.name} photo ${i + 1} in Cinema Lightbox`}
                className="block h-full w-full cursor-zoom-in"
              >
                <SmartImage
                  src={getImageSrc(url, 'full')}
                  alt={`${spot.name} — photo ${i + 1} of ${images.length}`}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  className="h-full w-full bg-ink"
                  imgClassName="h-full w-full object-cover transition-transform duration-500 ease-out hover:scale-[1.03]"
                />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent"
      />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-1.5" role="group" aria-label="Choose photo">
          {images.map((url, i) => (
            <button
              key={url}
              type="button"
              data-cursor="view"
              data-detail-thumb
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              className={`overflow-hidden rounded-xl transition active:scale-95 ${
                i === index
                  ? 'h-10 w-12 ring-2 ring-white sm:h-14 sm:w-20'
                  : 'h-9 w-10 opacity-70 hover:opacity-100 sm:h-12 sm:w-14'
              }`}
            >
              <img
                src={getImageSrc(url, 'thumb')}
                alt=""
                loading="lazy"
                decoding="async"
                onError={(e) => handleImageFallback(e, url)}
                className="h-full w-full bg-ink-soft object-cover"
              />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => goTo(index - 1)}
            aria-label="Previous photo"
            className="glass hidden h-10 w-10 items-center justify-center rounded-full text-ink transition active:scale-95 sm:flex"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          </button>
          <span className="glass-dark rounded-full px-3 py-2 text-xs font-semibold text-white tabular-nums">
            {index + 1} / {images.length}
          </span>
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => goTo(index + 1)}
            aria-label="Next photo"
            className="glass hidden h-10 w-10 items-center justify-center rounded-full text-ink transition active:scale-95 sm:flex"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => openLightbox(spot.id, index)}
            aria-label="Open photo in Cinema Lightbox"
            className="glass-dark flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-white/45 active:scale-95"
          >
            <Maximize2 className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      {credit && (
        <a
          href={credit}
          target="_blank"
          rel="noopener noreferrer"
          data-cursor="magnetic"
          className="glass-dark absolute top-4 left-4 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/90 transition hover:text-white"
        >
          Photo · Wikimedia Commons
          <ExternalLink className="h-3 w-3" strokeWidth={2.2} />
        </a>
      )}
    </div>
  );
}

function InfoCard({ icon: Icon, title, children, className = '' }) {
  return (
    <div
      data-detail-stagger
      className={`rounded-2xl border border-line bg-white p-4 transition-colors duration-300 dark:border-white/[0.09] dark:bg-[#111113] sm:p-5 ${className}`}
    >
      <p className="flex items-center gap-2 text-xs font-medium text-ink-soft dark:text-zinc-400">
        <Icon className="h-3.5 w-3.5 text-ink dark:text-stone-200" strokeWidth={1.25} aria-hidden="true" />
        {title}
      </p>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

function DetailInfo({ spot, titleId, nextSpot, onNext }) {
  const chapter = chapterByCategory[spot.category];
  const { openPosterStudio } = useShowcase();
  const { weather, loading: weatherLoading } = useLiveWeather(spot);
  const bstTime = useBangladeshTime();
  const weatherRowRef = useRef(null);

  useLayoutEffect(() => {
    const row = weatherRowRef.current;
    if (!row || weatherLoading || !weather || window.matchMedia(MEDIA.reduceMotion).matches) return;
    gsap.fromTo(
      row,
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }, [spot.id, weatherLoading, weather]);

  return (
    <div
      className="p-5 pb-10 sm:p-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:p-10"
      data-lenis-prevent
    >
      <div data-detail-stagger className="flex flex-wrap items-center gap-1.5 pr-12">
        <MetaPill tone="ink">
          {chapter?.number} · {spot.category}
        </MetaPill>
        <MetaPill icon={MapPin}>{spot.division} Division</MetaPill>
        <MetaPill>{spot.district}</MetaPill>
        <JourneyBookmarkButton spotId={spot.id} spotName={spot.name} showLabel />
        <MagneticWrap maxOffset={4}>
          <button
            type="button"
            data-create-poster-btn
            onClick={() => openPosterStudio(spot.id)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-emerald-500/45 hover:bg-emerald-500/[0.06] hover:text-emerald-700 active:scale-95 dark:border-white/12 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:border-emerald-400/40 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-300"
          >
            <ImageIcon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Create Poster</span>
          </button>
        </MagneticWrap>
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <h2
          id={titleId}
          data-detail-stagger
          className="font-display leading-[1.14] font-bold tracking-[-0.025em] text-ink pb-[0.16em] -mb-[0.16em] dark:text-stone-100"
          style={{ fontSize: 'clamp(2rem, 4vw, 3.4rem)' }}
        >
          {spot.name}
        </h2>
        <div data-detail-stagger className="shrink-0 pt-1">
          <ArchivalStamp spot={spot} />
        </div>
      </div>
      <p
        data-detail-stagger
        className="editorial-hanging mt-3 font-serif text-xl leading-[1.28] italic text-ink-soft dark:text-[#C8C3B9] sm:text-2xl"
      >
        {spot.tagline}
      </p>

      {/* [Graphic #8] Regional 4-tone landscape pigment swatch strip */}
      <div data-detail-stagger data-regional-swatches className="mt-4">
        <div className="flex h-1.5 w-full overflow-hidden rounded-full border border-hairline-editorial">
          {(CHAPTER_SWATCHES[spot.category] ?? CHAPTER_SWATCHES.Hills).map((sw) => (
            <span
              key={sw.name}
              className="h-full flex-1"
              style={{ backgroundColor: sw.hex }}
              title={`${sw.name} (${sw.hex})`}
            />
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-1 font-mono text-[9.5px] tracking-[0.08em] text-ink-soft/80 uppercase dark:text-[#9C978E]">
          {(CHAPTER_SWATCHES[spot.category] ?? CHAPTER_SWATCHES.Hills).map((sw) => (
            <span key={sw.name} className="truncate">
              {sw.name}
            </span>
          ))}
        </div>
      </div>

      {/* [Micro-Craft #5] Editorial Magazine Drop Cap on English description */}
      <p
        data-detail-stagger
        className="editorial-drop-cap editorial-hanging mt-5 text-sm leading-relaxed text-ink-soft first-letter:text-ink dark:text-slate-400 dark:first-letter:text-[#F2EFE9] sm:text-[15px]"
      >
        {spot.description}
      </p>

      {/* [Graphic #17] Swiss 1px-hairline architectural telemetry & coordinate spec grid */}
      <div
        data-detail-stagger
        data-detail-spec-grid
        className="mt-6 overflow-hidden rounded-xl border border-hairline-editorial bg-card/55 dark:bg-[#111317]"
      >
        <div className="grid grid-cols-2 divide-x divide-hairline-editorial border-b border-hairline-editorial">
          <div className="p-3.5 sm:p-4">
            <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
              Coordinates
            </p>
            <p className="mt-1 font-mono text-[11px] font-semibold whitespace-nowrap text-ink tabular-nums dark:text-[#F2EFE9] sm:text-xs">
              {formatCoordinates(spot.coordinates)}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
              Region
            </p>
            <p className="mt-1 truncate text-xs font-semibold text-ink dark:text-[#F2EFE9] sm:text-sm">
              {spot.district} · {spot.division}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-hairline-editorial">
          <div className="p-3.5 sm:p-4">
            <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
              Best Window
            </p>
            <p className="mt-1 text-xs font-semibold text-ink dark:text-[#F2EFE9] sm:text-sm">
              {getSeasonWindow(spot)}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
              Live Condition
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-ink tabular-nums dark:text-[#F2EFE9] sm:text-sm">
              {Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C'} ·{' '}
              {Number.isFinite(weather?.windspeed) ? `${weather.windspeed} km/h` : '--'}
            </p>
          </div>
        </div>
      </div>

      <h3 data-detail-stagger className="mt-8 text-xs font-medium text-ink-soft dark:text-zinc-400">
        Highlights
      </h3>
      <ol className="mt-2">
        {spot.highlights.map((item, i) => (
          <li
            key={item}
            data-detail-stagger
            className="flex gap-4 border-t border-line py-3.5 text-sm leading-relaxed text-ink dark:border-white/10 dark:text-slate-100"
          >
            <span className="font-display text-sm font-bold text-mist tabular-nums">
              {String(i + 1).padStart(2, '0')}
            </span>
            {item}
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <InfoCard icon={CalendarDays} title="Best Time">
          <p className="text-sm font-semibold text-ink dark:text-slate-50">{getSeasonWindow(spot)}</p>
          {getSeasonReason(spot) && (
            <p className="mt-1 text-xs leading-relaxed text-ink-soft dark:text-slate-400">{getSeasonReason(spot)}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-1">
            {spot.seasons.map((s) => (
              <MetaPill key={s}>{s}</MetaPill>
            ))}
          </div>
        </InfoCard>

        <InfoCard icon={Navigation} title="Coordinates">
          <p className="font-mono text-sm font-semibold text-ink tabular-nums dark:text-slate-50">
            {formatCoordinates(spot.coordinates)}
          </p>
          <MagneticWrap maxOffset={4}>
            <a
              href={getMapsUrl(spot.coordinates)}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor="magnetic"
              className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-ink-soft active:scale-95 dark:bg-white dark:text-[#0A0A0B] dark:hover:bg-slate-200"
            >
              Open in Google Maps
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={2.2} />
            </a>
          </MagneticWrap>
        </InfoCard>

        <InfoCard icon={CloudSun} title="Live Weather" className="sm:col-span-2">
          <div data-detail-weather className="min-h-[44px]">
            {weatherLoading && !weather ? (
              <div className="flex flex-wrap items-center gap-2.5" aria-hidden="true">
                <div className="h-10 w-36 animate-pulse rounded-2xl bg-line dark:bg-white/10" />
                <div className="h-9 w-28 animate-pulse rounded-full bg-line dark:bg-white/10" />
                <div className="h-9 w-28 animate-pulse rounded-full bg-line dark:bg-white/10" />
              </div>
            ) : (
              <div
                ref={weatherRowRef}
                className="flex flex-wrap items-center justify-between gap-3 will-change-transform"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-canvas text-bd-green dark:bg-white/[0.07] dark:text-emerald-400">
                    <WeatherConditionIcon icon={weather?.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold tracking-tight text-ink tabular-nums dark:text-stone-50">
                        {Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C'}
                      </span>
                      <span className="text-sm font-medium text-ink-soft dark:text-zinc-300">
                        {weather?.label ?? 'Clear'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink tabular-nums dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200">
                    <Wind className="h-3.5 w-3.5 text-mist" strokeWidth={2} aria-hidden="true" />
                    {Number.isFinite(weather?.windspeed) ? weather.windspeed : '--'} km/h wind
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 font-mono text-xs font-medium text-ink tabular-nums dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-mist" strokeWidth={2} aria-hidden="true" />
                    {bstTime}
                  </span>
                </div>
              </div>
            )}
          </div>
        </InfoCard>

        <GoldenHourArc spot={spot} className="sm:col-span-2" />

        <InfoCard icon={Route} title="Route Guide" className="sm:col-span-2">
          <p className="text-sm leading-relaxed text-ink-soft dark:text-slate-400">{spot.howToGo}</p>
        </InfoCard>
      </div>

      <button
        type="button"
        data-detail-stagger
        data-cursor="explore"
        onClick={onNext}
        className="group mt-6 flex w-full items-center justify-between gap-4 rounded-2xl border border-line bg-card p-3 pr-5 text-left transition-colors hover:border-haze active:scale-[0.98] dark:border-white/10 dark:bg-[#111317] dark:hover:border-white/25"
      >
        <span className="flex min-w-0 items-center gap-3">
          <img
            src={getImageSrc(nextSpot.images.cover, 'thumb')}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(e) => handleImageFallback(e, nextSpot.images.cover)}
            className="h-14 w-14 shrink-0 rounded-xl bg-line object-cover"
          />
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold tracking-[0.2em] text-mist uppercase">
              Next destination
            </span>
            <span className="block truncate font-display text-lg font-bold text-ink dark:text-slate-50">
              {nextSpot.name}
            </span>
          </span>
        </span>
        <ArrowRight
          className="h-5 w-5 shrink-0 text-ink transition group-hover:translate-x-1 dark:text-slate-100"
          strokeWidth={2}
        />
      </button>
    </div>
  );
}

function DetailDialog() {
  const { activeSpot: spot, spots, openSpot, closeSpot, lightbox } = useShowcase();
  const isDesktop = useMediaQuery(MEDIA.desktop);
  const titleId = useId();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const contentRef = useRef(null);
  const closeRef = useRef(null);
  const closingRef = useRef(false);
  const dragRef = useRef(null);
  const lightboxOpenRef = useRef(Boolean(lightbox));

  useEffect(() => {
    lightboxOpenRef.current = Boolean(lightbox);
  }, [lightbox]);

  useScrollLock(true);

  const currentIndex = spots.findIndex((s) => s.id === spot.id);
  const nextSpot = spots[(currentIndex + 1) % spots.length];

  // Backdrop blur bloom + spring scale pop (`back.out(1.25)`) entrance.
  useLayoutEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const d = reduce ? 0 : 1;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.32 * d, ease: 'power2.out' }
      );
      if (isDesktop) {
        gsap.fromTo(
          panelRef.current,
          { opacity: 0, y: 16, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.45 * d, ease: 'power4.out', clearProps: 'transform,opacity' }
        );
      } else {
        gsap.fromTo(
          panelRef.current,
          { yPercent: 100, y: 0 },
          { yPercent: 0, duration: 0.56 * d, ease: 'expo.out', clearProps: 'transform' }
        );
      }
    });
    return () => ctx.revert();
  }, [isDesktop]);

  // Staggered kinetic entrances for metadata badges, description, highlights, and travel cards.
  useLayoutEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (reduce || !contentRef.current) return undefined;

    const ctx = gsap.context(() => {
      const items = contentRef.current.querySelectorAll('[data-detail-stagger]');
      const thumbs = contentRef.current.querySelectorAll('[data-detail-thumb]');
      gsap.fromTo(
        items,
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.48,
          stagger: 0.04,
          delay: 0.08,
          ease: 'expo.out',
          clearProps: 'transform,opacity',
        }
      );
      if (thumbs.length > 0) {
        gsap.fromTo(
          thumbs,
          { scale: 0.85, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.45,
            stagger: 0.05,
            delay: 0.16,
            ease: 'back.out(1.35)',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, contentRef);

    return () => ctx.revert();
  }, [spot.id]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (reduce) {
      closeSpot();
      return;
    }
    const tl = gsap.timeline({ onComplete: closeSpot });
    tl.to(backdropRef.current, { opacity: 0, duration: 0.24 }, 0);
    tl.to(
      panelRef.current,
      isDesktop
        ? { opacity: 0, y: 28, scale: 0.95, duration: 0.28, ease: 'power2.in' }
        : { yPercent: 100, duration: 0.36, ease: 'power3.in' },
      0
    );
  }, [closeSpot, isDesktop]);

  // Focus management, Escape to close, and focus trap.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (e) => {
      if (lightboxOpenRef.current) return;
      if (document.querySelector('[data-command-palette], [data-poster-studio]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    };
  }, [requestClose]);

  // Touch-swipe-down to dismiss (mobile bottom sheet).
  const onDragStart = (e) => {
    if (isDesktop) return;
    dragRef.current = { startY: e.clientY, startTime: performance.now(), dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDragMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.startY);
    gsap.set(panelRef.current, { y: drag.dy });
    gsap.set(backdropRef.current, { opacity: 1 - Math.min(drag.dy / 700, 0.6) });
  };
  const onDragEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    const velocity = drag.dy / Math.max(performance.now() - drag.startTime, 1);
    if (drag.dy > 120 || (drag.dy > 30 && velocity > 0.6)) {
      requestClose();
    } else {
      gsap.to(panelRef.current, { y: 0, duration: 0.4, ease: 'power3.out' });
      gsap.to(backdropRef.current, { opacity: 1, duration: 0.3 });
    }
  };

  return (
    <div data-spot-detail className="fixed inset-0 z-[100]">
      {/* [Graphic #18] Deep obsidian optical dimmer (no heavy laggy blur) */}
      <div
        ref={backdropRef}
        onClick={requestClose}
        aria-hidden="true"
        className="absolute inset-0 bg-black/72"
      />

      <div className="pointer-events-none absolute inset-0 flex items-end justify-center lg:items-center lg:p-8">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="dark-top-rim modal-starting-enter pointer-events-auto relative flex h-[92svh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF9F6] will-change-transform dark:border-t dark:border-white/[0.1] dark:bg-[#090A0C] dark:ring-1 dark:ring-inset dark:ring-white/10 lg:h-[min(86vh,860px)] lg:max-w-6xl lg:flex-row lg:rounded-2xl lg:border lg:border-hairline-editorial lg:bg-[#FAF9F6] dark:lg:bg-[#090A0C]"
        >
          <div
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing lg:hidden"
            aria-hidden="true"
          >
            <span className="h-1.5 w-12 rounded-full bg-haze dark:bg-white/20" />
          </div>

          <button
            ref={closeRef}
            type="button"
            data-cursor="magnetic"
            onClick={requestClose}
            aria-label="Close details"
            className="absolute top-10 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-canvas active:scale-95 dark:border dark:border-white/15 dark:bg-[#111317] dark:text-[#F2EFE9] lg:top-5 lg:right-5 lg:h-11 lg:w-11 lg:bg-ink lg:text-white lg:hover:bg-ink-soft dark:lg:border-transparent dark:lg:bg-[#F2EFE9] dark:lg:text-[#090A0C] dark:lg:hover:bg-stone-200"
          >
            <X className="h-5 w-5" strokeWidth={1.25} />
          </button>

          <div
            key={spot.id}
            ref={contentRef}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:flex-row lg:overflow-hidden"
            data-lenis-prevent
          >
            <DetailGallery spot={spot} />
            <DetailInfo spot={spot} titleId={titleId} nextSpot={nextSpot} onNext={() => openSpot(nextSpot.id)} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Spot detail: spring-physics glassmorphic modal on desktop, touch-swipeable bottom sheet on mobile. */
export function SpotDetail() {
  const { activeSpot } = useShowcase();
  if (!activeSpot) return null;
  return createPortal(<DetailDialog />, document.body);
}
