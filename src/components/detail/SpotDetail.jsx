import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CalendarDays,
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
import { CHAPTERS, getSpotBengaliName } from '@data';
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
  haversineKm,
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

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAME_MAP = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
};

const MONTH_RANGE_GLOBAL_RE =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+to\s+(January|February|March|April|May|June|July|August|September|October|November|December)\b/gi;

// [Upgrade #5] Pure 12-month peak visiting window parser derived from spot metadata
function getPeakMonths(spot) {
  const active = new Array(12).fill(false);
  const text = spot?.bestTime ?? '';
  const matches = [...text.matchAll(MONTH_RANGE_GLOBAL_RE)];

  if (matches.length > 0) {
    matches.forEach((m) => {
      const start = MONTH_NAME_MAP[m[1].toLowerCase()];
      const end = MONTH_NAME_MAP[m[2].toLowerCase()];
      if (typeof start !== 'number' || typeof end !== 'number') return;
      let idx = start;
      for (let guard = 0; guard < 12; guard += 1) {
        active[idx] = true;
        if (idx === end) break;
        idx = (idx + 1) % 12;
      }
    });
    return active;
  }

  const seasons = spot?.seasons ?? [];
  if (seasons.includes('Year-Round')) {
    return new Array(12).fill(true);
  }
  if (seasons.includes('Winter')) [10, 11, 0, 1].forEach((m) => (active[m] = true));
  if (seasons.includes('Monsoon')) [5, 6, 7, 8].forEach((m) => (active[m] = true));
  if (!active.some(Boolean)) {
    [9, 10, 11, 0, 1, 2].forEach((m) => (active[m] = true));
  }
  return active;
}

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

function InfoCard({ icon: Icon, title, children, className = '' }) {
  return (
    <div
      data-detail-stagger
      className={`dark-top-rim rounded-2xl border border-line bg-[#EAE0D0]/65 p-4 transition-colors duration-300 dark:border-white/[0.09] dark:bg-[#111317] sm:p-5 ${className}`}
    >
      <p className="flex items-center gap-2 text-xs font-medium text-ink-soft dark:text-zinc-400">
        <Icon className="h-3.5 w-3.5 text-ink dark:text-stone-200" strokeWidth={1.25} aria-hidden="true" />
        {title}
      </p>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

/**
 * [Upgrade #5] NatGeo Magazine Dossier Content:
 * 1) Full-bleed editorial cover header with Bengali + English display lockup
 * 2) Flush 4-tone Regional Color Swatch Strip + interactive Photo Deck (opens z-[120] Lightbox)
 * 3) Drop-cap editorial narrative + Swiss 2×2 spec grid
 * 4) 12-Month Peak Season Bar (Jan → Dec)
 * 5) Highlights, Live Weather, Sky-Spectrum Golden Hour Arc, Route Guide
 * 6) "Nearby Places" Quick-Jump Row (3 closest destinations by Haversine distance)
 */
function DossierBody({ spot, allSpots, titleId, onSelectSpot }) {
  const chapter = chapterByCategory[spot.category];
  const { openPosterStudio, openLightbox } = useShowcase();
  const { weather, loading: weatherLoading } = useLiveWeather(spot);
  const bstTime = useBangladeshTime();
  const weatherRowRef = useRef(null);

  const images = useMemo(() => getSpotImages(spot), [spot]);
  const credit = getCommonsPage(images[0]);
  const bengaliName = getSpotBengaliName(spot);
  const peakMonths = useMemo(() => getPeakMonths(spot), [spot]);
  const accentHex = chapter?.accentLight ?? chapter?.accent ?? '#4C8C64';
  const swatchList = CHAPTER_SWATCHES[spot.category] ?? CHAPTER_SWATCHES.Hills;

  const nearbySpots = useMemo(() => {
    if (!spot?.coordinates || !Array.isArray(allSpots)) return [];
    return allSpots
      .filter((other) => other.id !== spot.id && other.coordinates)
      .map((other) => ({
        spot: other,
        km: haversineKm(spot.coordinates, other.coordinates),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 3);
  }, [spot, allSpots]);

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
    <div className="flex flex-col">
      {/* 1. Full-Bleed Editorial Cover Header */}
      <div className="relative h-[40svh] max-h-[440px] min-h-[280px] w-full shrink-0 overflow-hidden bg-[#090A0C] sm:h-[44vh]">
        <button
          type="button"
          data-cursor="DRAG"
          data-detail-open-lightbox
          onClick={() => openLightbox(spot.id, 0)}
          aria-label={`Open ${spot.name} cover photo in fullscreen lightbox`}
          className="group relative block h-full w-full cursor-zoom-in text-left"
        >
          <SmartImage
            src={getImageSrc(images[0], 'full')}
            fallbackSrc={images[0]}
            alt={spot.name}
            loading="eager"
            className="h-full w-full bg-[#090A0C]"
            imgClassName="editorial-film-photo h-full w-full object-cover object-center group-hover:scale-[1.03]"
          />
          <span
            aria-hidden="true"
            className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 h-[72%]"
          />
        </button>

        {credit && (
          <a
            href={credit}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor="magnetic"
            className="glass-dark absolute top-4 left-4 z-10 inline-flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-medium tracking-wide text-white/90 transition hover:text-white"
          >
            Photo · Wikimedia Commons
            <ExternalLink className="h-3 w-3" strokeWidth={1.25} />
          </a>
        )}

        <button
          type="button"
          data-cursor="magnetic"
          onClick={() => openLightbox(spot.id, 0)}
          aria-label="Open fullscreen photo lightbox"
          className="glass-dark absolute top-4 right-16 z-10 inline-flex h-10 items-center gap-1.5 rounded-full border border-white/20 px-3 text-[11px] font-medium text-white transition hover:border-white/45 active:scale-95 lg:top-5 lg:right-20 lg:h-11"
        >
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.25} />
          <span className="hidden sm:inline">Fullscreen</span>
        </button>

        {/* Bottom Cover Display Lockup */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-5 pb-5 sm:px-8 sm:pb-7 lg:px-10">
          <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#F2EFE9]/80 uppercase tabular-nums sm:text-[11px]">
            № {chapter?.number} · {spot.category} · {spot.division} Division
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h2
              id={titleId}
              className="pb-[0.12em] -mb-[0.12em] font-display leading-[1.12] font-bold tracking-[-0.025em] text-[#F2EFE9]"
              style={{ fontSize: 'clamp(2rem, 4.4vw, 3.6rem)' }}
            >
              {spot.name}
            </h2>
            {bengaliName && bengaliName !== spot.name && (
              <span
                className="text-lg font-medium tracking-normal text-[#F2EFE9]/80 sm:text-2xl"
                style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
              >
                {bengaliName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Flush 4-Tone Regional Color Swatch Strip */}
      <div data-detail-stagger data-regional-swatches className="w-full shrink-0 border-b border-hairline-editorial">
        <div className="flex h-2 w-full">
          {swatchList.map((sw) => (
            <span
              key={sw.name}
              className="h-full flex-1"
              style={{ backgroundColor: sw.hex }}
              title={`${sw.name} (${sw.hex})`}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2 bg-card/70 px-5 py-2 font-mono text-[9.5px] tracking-[0.1em] text-ink-soft uppercase dark:bg-[#111317] dark:text-[#9C978E] sm:px-8 lg:px-10">
          {swatchList.map((sw) => (
            <span key={sw.name} className="truncate">
              {sw.name}
            </span>
          ))}
        </div>
      </div>

      {/* Dossier Reading Container */}
      <div className="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-10">
        {/* Action Bar + Archival Stamp */}
        <div
          data-detail-stagger
          className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline-editorial pb-6"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <MetaPill tone="ink">
              {chapter?.number} · {spot.category}
            </MetaPill>
            <MetaPill icon={MapPin}>{spot.district}</MetaPill>
            <JourneyBookmarkButton spotId={spot.id} spotName={spot.name} showLabel />
            <MagneticWrap maxOffset={4}>
              <button
                type="button"
                data-create-poster-btn
                onClick={() => openPosterStudio(spot.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#EAE0D0] px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-ink/40 hover:bg-[#E2D6C3] active:scale-95 dark:border-white/12 dark:bg-[#181B21] dark:text-[#F2EFE9] dark:hover:border-white/30"
              >
                <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.25} aria-hidden="true" />
                <span>Create Poster</span>
              </button>
            </MagneticWrap>
          </div>
          <ArchivalStamp spot={spot} />
        </div>

        {/* Poetic Tagline + Drop Cap Prose */}
        <p
          data-detail-stagger
          className="editorial-hanging mt-6 font-serif text-2xl leading-[1.28] italic text-ink dark:text-[#F2EFE9] sm:text-[1.75rem]"
        >
          {spot.tagline}
        </p>

        <p
          data-detail-stagger
          className="editorial-drop-cap editorial-hanging mt-5 text-[15px] leading-[1.72] text-ink-soft first-letter:text-ink dark:text-[#B8B3AA] dark:first-letter:text-[#F2EFE9] sm:text-base"
        >
          {spot.description}
        </p>

        {/* Swiss 2×2 Hairline Telemetry Spec Grid */}
        <div
          data-detail-stagger
          data-detail-spec-grid
          className="mt-7 overflow-hidden rounded-xl border border-hairline-editorial bg-card/55 dark:bg-[#111317]"
        >
          <div className="grid grid-cols-1 divide-y divide-hairline-editorial border-b border-hairline-editorial sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
                Coordinates
              </p>
              <p className="mt-1 font-mono text-[11px] font-semibold whitespace-nowrap text-ink tabular-nums dark:text-[#F2EFE9] sm:text-xs">
                {formatCoordinates(spot.coordinates)}
              </p>
            </div>
            <div className="p-4">
              <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
                Region
              </p>
              <p className="mt-1 truncate text-xs font-semibold text-ink dark:text-[#F2EFE9] sm:text-sm">
                {spot.district} · {spot.division}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-hairline-editorial sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-soft uppercase dark:text-[#9C978E]">
                Best Window
              </p>
              <p className="mt-1 text-xs font-semibold text-ink dark:text-[#F2EFE9] sm:text-sm">
                {getSeasonWindow(spot)}
              </p>
            </div>
            <div className="p-4">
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

        {/* 12-Month Peak Season Bar (Jan → Dec) */}
        <div
          data-detail-stagger
          data-peak-season-bar
          className="dark-top-rim mt-6 rounded-2xl border border-hairline-editorial bg-[#EAE0D0]/55 p-4 dark:bg-[#111317] sm:p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-medium text-ink-soft dark:text-zinc-400">
              <CalendarDays className="h-3.5 w-3.5 text-ink dark:text-[#F2EFE9]" strokeWidth={1.25} aria-hidden="true" />
              <span>12-Month Peak Season</span>
            </p>
            <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-ink-soft uppercase tabular-nums dark:text-[#9C978E]">
              {getSeasonWindow(spot)}
            </span>
          </div>

          <div
            className="mt-4 grid grid-cols-6 gap-1.5 sm:grid-cols-12"
            role="list"
            aria-label={`Peak travel months for ${spot.name}`}
          >
            {MONTH_LABELS.map((month, idx) => {
              const isPeak = peakMonths[idx];
              return (
                <div
                  key={month}
                  role="listitem"
                  data-peak-month={month}
                  data-peak-active={isPeak ? 'true' : 'false'}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-full rounded-sm transition-colors ${
                      isPeak ? '' : 'bg-line/70 dark:bg-white/[0.08]'
                    }`}
                    style={isPeak ? { backgroundColor: accentHex } : undefined}
                  />
                  <span
                    className={`font-mono text-[9.5px] uppercase tabular-nums ${
                      isPeak
                        ? 'font-semibold text-ink dark:text-[#F2EFE9]'
                        : 'text-ink-soft/55 dark:text-[#9C978E]/55'
                    }`}
                  >
                    {month}
                  </span>
                </div>
              );
            })}
          </div>
          {getSeasonReason(spot) && (
            <p className="mt-3 border-t border-hairline-editorial/70 pt-2.5 text-xs leading-relaxed text-ink-soft dark:text-[#9C978E]">
              {getSeasonReason(spot)}
            </p>
          )}
        </div>

        {/* Interactive Photo Deck (opens distraction-free z-[120] Fullscreen Lightbox) */}
        <div data-detail-stagger className="mt-7">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h3 className="font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase dark:text-[#9C978E]">
              Photo Deck · Click any frame to inspect fullscreen
            </h3>
            <span className="font-mono text-[10px] text-ink-soft tabular-nums dark:text-[#9C978E]">
              {images.length} plates
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {images.map((url, idx) => (
              <button
                key={url}
                type="button"
                data-detail-thumb
                data-cursor-circle="Fullscreen"
                onClick={() => openLightbox(spot.id, idx)}
                aria-label={`Open ${spot.name} photo ${idx + 1} in fullscreen lightbox`}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-hairline-editorial bg-[#090A0C]"
              >
                <img
                  src={getImageSrc(url, 'thumb')}
                  alt={`${spot.name} — plate ${idx + 1}`}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => handleImageFallback(e, url)}
                  className="editorial-film-photo h-full w-full object-cover group-hover:scale-[1.05]"
                />
                <span className="absolute right-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-md bg-[#090A0C]/75 text-[#F2EFE9] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  <Maximize2 className="h-3 w-3" strokeWidth={1.25} />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Highlights */}
        <h3
          data-detail-stagger
          className="mt-8 font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase dark:text-[#9C978E]"
        >
          Field Highlights
        </h3>
        <ol className="mt-2">
          {spot.highlights.map((item, i) => (
            <li
              key={item}
              data-detail-stagger
              className="flex gap-4 border-t border-line py-3.5 text-sm leading-relaxed text-ink dark:border-white/10 dark:text-[#F2EFE9]"
            >
              <span className="font-mono text-xs font-semibold text-mist tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              {item}
            </li>
          ))}
        </ol>

        {/* Live Weather, Golden Hour Arc, Maps & Route Guide */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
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
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-bd-green dark:bg-[#181B21] dark:text-[#4C8C64]">
                      <WeatherConditionIcon icon={weather?.icon} className="h-5 w-5" />
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold tracking-tight text-ink tabular-nums dark:text-[#F2EFE9]">
                        {Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C'}
                      </span>
                      <span className="text-sm font-medium text-ink-soft dark:text-[#9C978E]">
                        {weather?.label ?? 'Clear'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink tabular-nums dark:border-white/10 dark:bg-[#181B21] dark:text-[#F2EFE9]">
                      <Wind className="h-3.5 w-3.5 text-mist" strokeWidth={1.25} aria-hidden="true" />
                      {Number.isFinite(weather?.windspeed) ? weather.windspeed : '--'} km/h wind
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 font-mono text-xs font-medium text-ink tabular-nums dark:border-white/10 dark:bg-[#181B21] dark:text-[#F2EFE9]">
                      <Clock className="h-3.5 w-3.5 text-mist" strokeWidth={1.25} aria-hidden="true" />
                      {bstTime}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </InfoCard>

          <GoldenHourArc spot={spot} className="sm:col-span-2" />

          <InfoCard icon={Route} title="Route Guide">
            <p className="text-sm leading-relaxed text-ink-soft dark:text-[#9C978E]">{spot.howToGo}</p>
          </InfoCard>

          <InfoCard icon={Navigation} title="Navigation">
            <p className="font-mono text-xs font-semibold text-ink tabular-nums dark:text-[#F2EFE9] sm:text-sm">
              {formatCoordinates(spot.coordinates)}
            </p>
            <MagneticWrap maxOffset={4}>
              <a
                href={getMapsUrl(spot.coordinates)}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="magnetic"
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-xs font-semibold text-[#FAF5EC] transition-colors hover:bg-[#312922] active:scale-95 dark:bg-[#F2EFE9] dark:text-[#090A0C]"
              >
                Open in Google Maps
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.25} />
              </a>
            </MagneticWrap>
          </InfoCard>
        </div>

        {/* 6. "Nearby Places" Quick-Jump Row (3 closest destinations by Haversine distance) */}
        {nearbySpots.length > 0 && (
          <div data-detail-stagger data-nearby-places className="mt-8 border-t border-hairline-editorial pt-7">
            <div className="mb-3.5 flex items-baseline justify-between gap-2">
              <h3 className="font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase dark:text-[#9C978E]">
                Nearby Places · Quick Jump
              </h3>
              <span className="font-mono text-[10px] text-ink-soft/75 dark:text-[#9C978E]">
                Sorted by Haversine distance
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {nearbySpots.map(({ spot: nearSpot, km }) => (
                <button
                  key={nearSpot.id}
                  type="button"
                  data-nearby-card={nearSpot.id}
                  data-cursor="explore"
                  onClick={() => onSelectSpot(nearSpot.id)}
                  className="dark-top-rim group flex flex-col overflow-hidden rounded-xl border border-hairline-editorial bg-card text-left transition-colors hover:border-ink/30 active:scale-[0.98] dark:bg-[#111317] dark:hover:border-white/25"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#090A0C]">
                    <img
                      src={getImageSrc(nearSpot.images.cover, 'thumb')}
                      alt={nearSpot.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => handleImageFallback(e, nearSpot.images.cover)}
                      className="editorial-film-photo h-full w-full object-cover group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <p className="font-mono text-[9.5px] font-medium tracking-[0.16em] text-ink-soft uppercase tabular-nums dark:text-[#9C978E]">
                        {km} km away · {nearSpot.division}
                      </p>
                      <p className="mt-1 truncate font-display text-sm font-bold text-ink dark:text-[#F2EFE9]">
                        {nearSpot.name}
                      </p>
                    </div>
                    <span className="mt-2.5 inline-flex items-center gap-1 font-mono text-[10px] font-medium text-ink-soft group-hover:text-ink dark:text-[#9C978E] dark:group-hover:text-[#F2EFE9]">
                      <span>Open dossier</span>
                      <ArrowRight
                        className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5"
                        strokeWidth={1.25}
                      />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailDialog() {
  const { activeSpot: spot, spots, openSpot, closeSpot, lightbox } = useShowcase();
  const isDesktop = useMediaQuery(MEDIA.desktop);
  const titleId = useId();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const scrollBodyRef = useRef(null);
  const closeRef = useRef(null);
  const closingRef = useRef(false);
  const dragRef = useRef(null);
  const lightboxOpenRef = useRef(Boolean(lightbox));

  useEffect(() => {
    lightboxOpenRef.current = Boolean(lightbox);
  }, [lightbox]);

  useScrollLock(true);

  // Reset dossier scroll to top smoothly when transitioning to a nearby destination
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [spot.id]);

  // Entrance animation
  useLayoutEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const d = reduce ? 0 : 1;
    const ctx = gsap.context(() => {
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3 * d, ease: 'power2.out' });
      if (isDesktop) {
        gsap.fromTo(
          panelRef.current,
          { opacity: 0, y: 18, scale: 0.965 },
          { opacity: 1, y: 0, scale: 1, duration: 0.44 * d, ease: 'power4.out', clearProps: 'transform,opacity' }
        );
      } else {
        gsap.fromTo(
          panelRef.current,
          { yPercent: 100, y: 0 },
          { yPercent: 0, duration: 0.52 * d, ease: 'expo.out', clearProps: 'transform' }
        );
      }
    });
    return () => ctx.revert();
  }, [isDesktop]);

  // Staggered reveal on dossier swap
  useLayoutEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (reduce || !scrollBodyRef.current) return undefined;

    const ctx = gsap.context(() => {
      const items = scrollBodyRef.current.querySelectorAll('[data-detail-stagger]');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.45,
            stagger: 0.032,
            delay: 0.06,
            ease: 'expo.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, scrollBodyRef);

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
    let finished = false;
    let safetyTimer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (safetyTimer) window.clearTimeout(safetyTimer);
      closeSpot();
    };
    safetyTimer = window.setTimeout(finish, 460);

    gsap.killTweensOf([backdropRef.current, panelRef.current]);
    const tl = gsap.timeline({ onComplete: finish });
    tl.to(backdropRef.current, { opacity: 0, duration: 0.22 }, 0);
    tl.to(
      panelRef.current,
      isDesktop
        ? { opacity: 0, y: 24, scale: 0.96, duration: 0.26, ease: 'power2.in' }
        : { yPercent: 100, duration: 0.34, ease: 'power3.in' },
      0
    );
  }, [closeSpot, isDesktop]);

  // Focus management, deterministic Esc stack (lightbox closes first), and Tab trap
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (e) => {
      if (lightboxOpenRef.current || document.querySelector('[data-cinema-lightbox]')) return;
      if (document.querySelector('[data-command-palette], [data-poster-studio], [data-presenter-legend]')) return;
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
    <div data-spot-detail className="fixed inset-0 z-[104]">
      {/* [Graphic #18] Deep obsidian optical dimmer (no heavy blur) */}
      <div
        ref={backdropRef}
        onClick={requestClose}
        aria-hidden="true"
        className="absolute inset-0 bg-black/72"
      />

      <div className="pointer-events-none absolute inset-0 flex items-end justify-center lg:items-center lg:p-6">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="dark-top-rim modal-starting-enter pointer-events-auto relative flex h-[94svh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF5EC] will-change-transform dark:border-t dark:border-white/[0.1] dark:bg-[#090A0C] dark:ring-1 dark:ring-inset dark:ring-white/10 lg:h-[min(90vh,900px)] lg:max-w-5xl lg:rounded-2xl lg:border lg:border-hairline-editorial"
        >
          <div
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center bg-canvas active:cursor-grabbing dark:bg-[#090A0C] lg:hidden"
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
            className="absolute top-10 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#090A0C]/85 text-[#F2EFE9] transition-colors hover:bg-[#090A0C] active:scale-95 lg:top-5 lg:right-5 lg:h-11 lg:w-11"
          >
            <X className="h-5 w-5" strokeWidth={1.25} />
          </button>

          <div
            key={spot.id}
            ref={scrollBodyRef}
            data-dossier-scroll
            data-lenis-prevent
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <DossierBody spot={spot} allSpots={spots} titleId={titleId} onSelectSpot={openSpot} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** NatGeo Magazine Dossier modal (`z-[104]`) paired with `z-[120]` fullscreen lightbox. */
export function SpotDetail() {
  const { activeSpot } = useShowcase();
  if (!activeSpot) return null;
  return createPortal(<DetailDialog />, document.body);
}
