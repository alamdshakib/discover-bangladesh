import { memo, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { gsap, MEDIA } from '@animations';
import { useMagnetic, useShowcase } from '@hooks';
import {
  getImageSrc,
  getSeasonShort,
  getSpotImages,
  handleCardPointerLeave,
  handleCardPointerMove,
  handleImageFallback,
} from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { LiveWeatherPill } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';
import { TravelNotes } from './TravelNotes.jsx';

// Literal class names so Tailwind can detect them at build time.
const SPAN_CLASS = {
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  12: 'md:col-span-2 lg:col-span-12',
};

/**
 * Editorial destination card with a clean, completely level luxury hover:
 * subtle -6px vertical lift, soft shadow elevation, crisp border highlight,
 * smooth 1.05 inner cover photo zoom, shutter entrance, thumbnail switcher, and magnetic ↗ button.
 */
export const SpotCard = memo(function SpotCard({ spot, span = 6, label, onOpen }) {
  const { isInJourney } = useShowcase();
  const bookmarked = isInJourney(spot.id);
  const images = getSpotImages(spot);
  const [active, setActive] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const wide = span === 12;

  const photoStageRef = useRef(null);
  const actionBtnRef = useMagnetic({ strengthX: 11, strengthY: 11 });
  const hasSwitchedRef = useRef(false);

  const open = () => onOpen(spot.id);

  // Snappy thumbnail crossfade + subtle zoom-settle animation.
  useEffect(() => {
    if (!hasSwitchedRef.current) {
      hasSwitchedRef.current = true;
      return;
    }
    const stage = photoStageRef.current;
    if (!stage || window.matchMedia(MEDIA.reduceMotion).matches) return;
    gsap.fromTo(
      stage,
      { opacity: 0.45, scale: 1.04 },
      { opacity: 1, scale: 1, duration: 0.38, ease: 'power3.out', overwrite: 'auto' }
    );
  }, [active]);

  return (
    <div data-spot-card-wrap className={`cv-card-item ${SPAN_CLASS[span] ?? SPAN_CLASS[6]}`}>
      <article
        data-spot-card
        data-cursor-circle="See place"
        onPointerMove={handleCardPointerMove}
        onPointerLeave={handleCardPointerLeave}
        className="group relative flex h-full flex-col rounded-2xl border border-neutral-200/85 bg-card transition-[background-color,border-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-neutral-400/75 hover:shadow-[0_18px_42px_-24px_rgba(17,17,17,0.14)] dark:border-white/[0.09] dark:bg-[#111113] dark:hover:border-white/25 dark:hover:shadow-[0_22px_50px_-24px_rgba(0,0,0,0.82)]"
      >
        <span aria-hidden="true" data-card-luminous-border className="luminous-card-border" />
        {/* Media region — clean editorial frame with at most 1 quiet index mark at rest */}
        <div className={`relative ${wide ? 'h-64 sm:h-80 lg:h-[420px]' : 'h-64 sm:h-72 lg:h-[340px]'}`}>
          <div data-card-shutter className="absolute inset-0 overflow-hidden rounded-t-2xl bg-line">
            <button
              type="button"
              data-cursor-circle="See place"
              onClick={open}
              aria-label={`Open ${spot.name} details`}
              className="absolute inset-0 block h-full w-full cursor-zoom-in"
            >
              <div data-card-media className="absolute inset-x-0 -top-[10%] -bottom-[10%] will-change-transform">
                <div data-card-shutter-img className="h-full w-full">
                  <div ref={photoStageRef} className="h-full w-full">
                    <SmartImage
                      src={getImageSrc(images[active], 'card')}
                      fallbackSrc={images[active]}
                      alt={`${spot.name} — photo ${active + 1} of ${images.length}`}
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover transition-transform duration-[750ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.045]"
                    />
                  </div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
              />
            </button>
          </div>

          {/* Single quiet index mark over the photo */}
          <div className="pointer-events-none absolute top-3 left-3 z-10 sm:top-4 sm:left-4">
            <span className="inline-flex items-center rounded-lg border border-white/20 bg-black/68 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-white/95 uppercase">
              {label}
            </span>
          </div>

          {/* Thumbnail switcher appears quietly on hover / focus so photography breathes at rest */}
          <div
            role="group"
            aria-label={`${spot.name} photos`}
            className="absolute bottom-3 left-3 z-10 flex gap-1 rounded-xl border border-white/50 bg-[#FAF9F6]/94 p-1 opacity-90 shadow-sm transition-opacity duration-300 dark:border-white/15 dark:bg-[#111113]/94 sm:bottom-4 sm:left-4 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            {images.map((img, i) => (
              <button
                key={img}
                type="button"
                data-cursor="view"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1} of ${spot.name}`}
                aria-pressed={i === active}
                className={`h-7 w-7 overflow-hidden rounded-lg transition active:scale-95 sm:h-9 sm:w-9 ${
                  i === active
                    ? 'ring-2 ring-ink ring-offset-1 ring-offset-white dark:ring-white dark:ring-offset-[#111113]'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={getImageSrc(img, 'thumb')}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onError={(e) => handleImageFallback(e, img)}
                  className="h-full w-full bg-line object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Clean editorial caption block below the photo */}
        <div
          data-card-caption
          className={`flex flex-1 flex-col p-5 sm:p-6 ${
            wide ? 'lg:flex-row lg:items-start lg:gap-10 lg:p-8' : ''
          }`}
        >
          <div className={wide ? 'lg:flex-1' : ''}>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-medium text-ink-soft dark:text-zinc-400">
              <span className="truncate">
                {spot.division} · {spot.district} · <span className="whitespace-nowrap">{getSeasonShort(spot)}</span>
              </span>
              <LiveWeatherPill spot={spot} data-card-weather={spot.id} />
            </div>
            <h3 className="mt-2.5 font-display text-[1.55rem] leading-[1.12] font-bold tracking-[-0.03em] text-ink transition-colors duration-300 dark:text-stone-100 sm:text-[1.75rem]">
              <button
                type="button"
                data-cursor-circle="See place"
                onClick={open}
                className="relative inline-block pb-0.5 text-left transition-colors hover:text-ink-soft dark:hover:text-zinc-300"
              >
                <span>{spot.name}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-ink/45 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 dark:bg-stone-200/45"
                />
              </button>
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft transition-colors duration-300 dark:text-zinc-400">
              {spot.tagline}
            </p>
          </div>

          <div className={`mt-auto pt-5 ${wide ? 'lg:mt-0 lg:w-[44%] lg:pt-0' : ''}`}>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                data-cursor="magnetic"
                onClick={() => setNotesOpen((v) => !v)}
                aria-expanded={notesOpen}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas py-2 pr-2.5 pl-3.5 text-xs font-medium text-ink transition-colors duration-300 hover:border-haze active:scale-95 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/25"
              >
                Travel Notes
                <span className="text-mist" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-mist tabular-nums">2</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-300 ${notesOpen ? 'rotate-180' : ''}`}
                  strokeWidth={2}
                />
              </button>

              <div className="flex items-center gap-2">
                <JourneyBookmarkButton
                  spotId={spot.id}
                  spotName={spot.name}
                  className={`transition-opacity duration-200 ${
                    bookmarked ? 'opacity-100' : 'opacity-65 group-hover:opacity-100 focus-visible:opacity-100'
                  }`}
                />

                <button
                  ref={actionBtnRef}
                  type="button"
                  data-cursor="magnetic"
                  onClick={open}
                  aria-label={`Explore ${spot.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-[#FAF9F6] transition-colors duration-200 hover:bg-neutral-800 active:scale-95 dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
                >
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={2}
                  />
                </button>
              </div>
            </div>
            <TravelNotes spot={spot} open={notesOpen} />
          </div>
        </div>
      </article>
    </div>
  );
});
