import { memo, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { getSpotBengaliName } from '@data';
import { gsap, MEDIA } from '@animations';
import { useMagnetic, useShowcase } from '@hooks';
import {
  getImageSrc,
  getSeasonShort,
  getSpotImages,
  handleImageFallback,
} from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { LiveWeatherPill } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';
import { CropMarks } from '../ui/CropMarks.jsx';
import { TravelNotes } from './TravelNotes.jsx';

// Literal class names so Tailwind can detect them at build time.
const SPAN_CLASS = {
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
  7: 'lg:col-span-7',
  12: 'md:col-span-2 lg:col-span-12',
};

// [Micro-Craft #2] Chapter-tailored photographic aspect ratios
const CHAPTER_MEDIA_ASPECT = {
  Hills: {
    4: 'aspect-[16/10]',
    5: 'aspect-[16/10]',
    6: 'aspect-[16/10]',
    7: 'aspect-[16/9]',
    12: 'aspect-[16/9] lg:aspect-[21/9]',
  },
  Sea: {
    4: 'aspect-[16/10]',
    5: 'aspect-[16/10]',
    6: 'aspect-[16/10]',
    7: 'aspect-[16/9]',
    12: 'aspect-[16/9] lg:aspect-[21/9]',
  },
  Forest: {
    4: 'aspect-[3/4]',
    5: 'aspect-[4/5]',
    6: 'aspect-[4/5]',
    7: 'aspect-[4/5]',
    12: 'aspect-[16/10]',
  },
  Heritage: {
    4: 'aspect-[1/1]',
    5: 'aspect-[1/1]',
    6: 'aspect-[5/4]',
    7: 'aspect-[5/4]',
    12: 'aspect-[16/10]',
  },
};

/**
 * Editorial gallery-print destination card:
 * [Micro-Craft #1] 100% unobstructed photography (zero floating overlays),
 * [Micro-Craft #2] chapter-tailored aspect ratios,
 * [Micro-Craft #4] CSS-only sibling focus dimming,
 * [Micro-Craft #7] museum specimen label captions (`FIG. 14 · 21.42° N`),
 * [Micro-Craft #8] subtle corner crop marks on featured lead plates.
 */
export const SpotCard = memo(function SpotCard({
  spot,
  span = 6,
  label,
  accentColor,
  chapterCategory = 'Hills',
  figNumber = '01',
  isLead = false,
  onOpen,
}) {
  const { isInJourney } = useShowcase();
  const bookmarked = isInJourney(spot.id);
  const images = getSpotImages(spot);
  const [active, setActive] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const wide = span === 12;
  const bengaliName = getSpotBengaliName(spot);
  const catalogCode = label ? label.split(' · ')[0] : '';
  const latDisplay = Number.isFinite(spot?.coordinates?.lat)
    ? `${Math.abs(spot.coordinates.lat).toFixed(2)}° N`
    : spot.division.toUpperCase();
  const aspectMap = CHAPTER_MEDIA_ASPECT[chapterCategory] ?? CHAPTER_MEDIA_ASPECT.Hills;
  const mediaAspectClass = aspectMap[span] ?? aspectMap[6];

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
        className="dark-top-rim editorial-focus-item group relative flex h-full flex-col rounded-xl border border-black/10 bg-card dark:border-white/10 dark:bg-[#111317]"
      >
        {/* [Micro-Craft #1] 100% unobstructed gallery-print photograph with chapter-tailored aspect ratio */}
        <div className={`relative w-full ${mediaAspectClass}`}>
          {/* [Micro-Craft #8] Print-press corner crop marks on featured lead plates only */}
          {isLead && <CropMarks className="text-ink dark:text-[#F2EFE9]" />}

          <div
            data-card-shutter
            data-card-shutter-lead={isLead ? 'true' : undefined}
            className="absolute inset-0 overflow-hidden rounded-t-xl bg-line"
          >
            <button
              type="button"
              data-cursor-circle="See place"
              onClick={open}
              aria-label={`Open ${spot.name} details`}
              className="absolute inset-0 block h-full w-full cursor-zoom-in"
            >
              {/* [Graphic #12] Optical window parallax hook on featured lead plates (`scale-[1.10]`) */}
              <div
                data-card-media
                data-card-media-lead={isLead ? 'true' : undefined}
                className={`absolute inset-x-0 -top-[10%] -bottom-[10%] ${isLead ? 'scale-[1.10]' : ''}`}
              >
                <div data-card-shutter-img className="h-full w-full">
                  <div ref={photoStageRef} className="h-full w-full">
                    <SmartImage
                      src={getImageSrc(images[active], 'card')}
                      fallbackSrc={images[active]}
                      alt={`${spot.name} — photo ${active + 1} of ${images.length}`}
                      className="h-full w-full"
                      imgClassName="editorial-film-photo h-full w-full object-cover group-hover:scale-[1.035]"
                    />
                  </div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 h-2/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />
            </button>
          </div>
        </div>

        {/* [Micro-Craft #7] Museum Specimen Label 2-line architectural caption strip below photo plate */}
        <div
          data-card-caption
          className={`flex flex-1 flex-col border-t border-hairline-editorial p-5 sm:p-6 ${
            wide ? 'lg:flex-row lg:items-start lg:gap-10 lg:p-7' : ''
          }`}
        >
          <div className={wide ? 'lg:flex-1' : ''}>
            {/* Line 1: Bold title + Bengali subtitle | Right-aligned specimen label */}
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-display text-[1.4rem] leading-[1.15] font-bold tracking-[-0.02em] text-ink transition-colors duration-300 dark:text-[#F2EFE9] sm:text-[1.6rem]">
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
              <span
                data-specimen-label
                className="shrink-0 text-right font-mono text-[10px] font-medium tracking-[0.18em] uppercase tabular-nums text-ink-soft/80 dark:text-[#9C978E]"
              >
                <span
                  className="font-semibold"
                  style={accentColor ? { color: accentColor } : undefined}
                >
                  FIG. {figNumber}
                </span>{' '}
                · {latDisplay}
              </span>
            </div>

            {/* Line 2: Catalog index, division, season & live temperature */}
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 font-mono text-[10px] font-medium tracking-[0.16em] uppercase tabular-nums text-ink-soft/75 dark:text-[#9C978E]">
              <span className="inline-flex min-w-0 items-baseline gap-2">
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

            <p className="editorial-hanging mt-2 font-serif text-[16px] leading-[1.32] italic text-ink-soft transition-colors duration-300 dark:text-[#9C978E]">
              {spot.tagline}
            </p>
          </div>

          <div className={`mt-auto pt-5 ${wide ? 'lg:mt-0 lg:w-[40%] lg:pt-0' : ''}`}>
            <div className="flex items-center justify-between gap-3 border-t border-hairline-editorial/70 pt-3.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  data-cursor="magnetic"
                  onClick={() => setNotesOpen((v) => !v)}
                  aria-expanded={notesOpen}
                  className="inline-flex items-center gap-2 rounded-lg border border-hairline-editorial bg-canvas py-1.5 pr-2.5 pl-3 text-xs font-medium text-ink transition-colors duration-200 hover:bg-[var(--color-surface-step)] active:scale-95 dark:bg-[#181B21] dark:text-[#F2EFE9] dark:hover:bg-white/[0.08]"
                >
                  Travel Notes
                  <span className="text-mist" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-mist tabular-nums">2</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-300 ${notesOpen ? 'rotate-180' : ''}`}
                    strokeWidth={1.25}
                  />
                </button>

                {/* [Micro-Craft #1] Relocated compact 4-frame preview strip in card footer */}
                <div
                  role="group"
                  aria-label={`${spot.name} photos`}
                  className="hidden items-center gap-1 sm:flex"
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
                      className={`h-6 w-6 overflow-hidden rounded-md transition active:scale-95 ${
                        i === active
                          ? 'ring-1.5 ring-ink ring-offset-1 ring-offset-card dark:ring-[#F2EFE9] dark:ring-offset-[#111317]'
                          : 'opacity-55 hover:opacity-100'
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-[#F7F4EE] transition-colors duration-200 hover:opacity-85 active:scale-95 dark:bg-[#F2EFE9] dark:text-[#090A0C]"
                >
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={1.25}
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
