import { memo, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { getSpotBengaliName } from '@data';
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

const MEDIA_ASPECT_CLASS = {
  4: 'aspect-[4/3] lg:aspect-[4/5]',
  5: 'aspect-[4/3] lg:aspect-[4/5]',
  6: 'aspect-[4/3] lg:aspect-[4/3]',
  7: 'aspect-[16/10] lg:aspect-[16/10]',
  12: 'aspect-[16/10] lg:aspect-[21/9]',
};

/**
 * Editorial gallery-print destination card:
 * asymmetric magazine proportions, mounted `rounded-[2px]` photograph with subtle
 * inner hairline frame, crisp archival metadata strip (`№ 01.01`, Bengali subtitle),
 * level hover lift, and smooth `↗` arrow glide.
 */
export const SpotCard = memo(function SpotCard({ spot, span = 6, label, accentColor, onOpen }) {
  const { isInJourney } = useShowcase();
  const bookmarked = isInJourney(spot.id);
  const images = getSpotImages(spot);
  const [active, setActive] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const wide = span === 12;
  const bengaliName = getSpotBengaliName(spot);
  const catalogCode = label ? label.split(' · ')[0] : '';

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
        className="group relative flex h-full flex-col rounded-[2px] border border-hairline-editorial bg-card transition-[background-color,border-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ink/30 hover:shadow-[0_18px_42px_-24px_rgba(20,20,19,0.16)] dark:bg-[#111317] dark:hover:border-white/25 dark:hover:shadow-[0_22px_50px_-24px_rgba(0,0,0,0.85)]"
      >
        <span aria-hidden="true" data-card-luminous-border className="luminous-card-border" />
        {/* Mounted gallery-print media region with architectural aspect ratio */}
        <div className={`relative w-full ${MEDIA_ASPECT_CLASS[span] ?? MEDIA_ASPECT_CLASS[6]}`}>
          <div
            data-card-shutter
            className="absolute inset-0 overflow-hidden rounded-t-[2px] bg-line ring-1 ring-inset ring-black/10 dark:ring-white/10"
          >
            <button
              type="button"
              data-cursor-circle="See place"
              onClick={open}
              aria-label={`Open ${spot.name} details`}
              className="absolute inset-0 block h-full w-full cursor-zoom-in"
            >
              <div data-card-media className="absolute inset-x-0 -top-[10%] -bottom-[10%]">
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
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/40 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />
            </button>
          </div>

          {/* Thumbnail switcher appears quietly on hover / focus so photography breathes at rest */}
          <div
            role="group"
            aria-label={`${spot.name} photos`}
            className="absolute bottom-3 left-3 z-10 flex gap-1 rounded-[2px] border border-white/40 bg-[#F7F4EE]/94 p-1 opacity-90 shadow-sm transition-opacity duration-300 dark:border-white/15 dark:bg-[#090A0C]/94 sm:bottom-4 sm:left-4 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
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
                className={`h-7 w-7 overflow-hidden rounded-[2px] transition active:scale-95 sm:h-8 sm:w-8 ${
                  i === active
                    ? 'ring-2 ring-ink ring-offset-1 ring-offset-[#F7F4EE] dark:ring-[#F2EFE9] dark:ring-offset-[#090A0C]'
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

        {/* Clean archival metadata strip below the photo plate */}
        <div
          data-card-caption
          className={`flex flex-1 flex-col border-t border-hairline-editorial p-5 sm:p-6 ${
            wide ? 'lg:flex-row lg:items-start lg:gap-10 lg:p-7' : ''
          }`}
        >
          <div className={wide ? 'lg:flex-1' : ''}>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-medium text-ink-soft dark:text-[#9C978E]">
              <span className="inline-flex min-w-0 items-center gap-2">
                {catalogCode && (
                  <span
                    className="shrink-0 font-semibold tracking-[0.06em] tabular-nums"
                    style={accentColor ? { color: accentColor } : undefined}
                  >
                    № {catalogCode}
                  </span>
                )}
                <span className="text-ink-soft/35" aria-hidden="true">
                  /
                </span>
                <span className="truncate">
                  {spot.division} · <span className="whitespace-nowrap">{getSeasonShort(spot)}</span>
                </span>
              </span>
              <LiveWeatherPill spot={spot} data-card-weather={spot.id} />
            </div>
            <h3 className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-display text-[1.45rem] leading-[1.15] font-bold tracking-[-0.02em] text-ink transition-colors duration-300 dark:text-[#F2EFE9] sm:text-[1.65rem]">
              <button
                type="button"
                data-cursor-circle="See place"
                onClick={open}
                className="relative inline-block pb-0.5 text-left transition-colors hover:text-ink-soft dark:hover:text-[#C8C3B9]"
              >
                <span>{spot.name}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-ink/45 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 dark:bg-[#F2EFE9]/45"
                />
              </button>
              {bengaliName && bengaliName !== spot.name && (
                <span
                  className="text-sm leading-[1.35] font-medium tracking-normal text-ink-soft dark:text-[#9C978E]"
                  style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
                >
                  {bengaliName}
                </span>
              )}
            </h3>
            <p className="mt-2 font-serif text-[17px] leading-[1.32] italic text-ink-soft transition-colors duration-300 dark:text-[#9C978E]">
              {spot.tagline}
            </p>
          </div>

          <div className={`mt-auto pt-5 ${wide ? 'lg:mt-0 lg:w-[40%] lg:pt-0' : ''}`}>
            <div className="flex items-center justify-between gap-3 border-t border-hairline-editorial/70 pt-3.5">
              <button
                type="button"
                data-cursor="magnetic"
                onClick={() => setNotesOpen((v) => !v)}
                aria-expanded={notesOpen}
                className="inline-flex items-center gap-2 rounded-[2px] border border-hairline-editorial bg-canvas py-1.5 pr-2.5 pl-3 text-xs font-medium text-ink transition-colors duration-300 hover:border-haze active:scale-95 dark:bg-white/[0.04] dark:text-[#F2EFE9] dark:hover:border-white/25"
              >
                Travel Notes
                <span className="text-mist" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-mist tabular-nums">2</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${notesOpen ? 'rotate-180' : ''}`}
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-ink text-[#F7F4EE] transition-colors duration-200 hover:opacity-85 active:scale-95 dark:bg-[#F2EFE9] dark:text-[#090A0C]"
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
