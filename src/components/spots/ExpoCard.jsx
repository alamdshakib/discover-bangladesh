import { ArrowUpRight } from 'lucide-react';
import { CHAPTERS } from '@data';
import { useMagnetic, useShowcase } from '@hooks';
import { getImageSrc, handleCardPointerLeave, handleCardPointerMove } from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { LiveWeatherPill } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';

const chapterByCategory = Object.fromEntries(CHAPTERS.map((c) => [c.category, c]));

/**
 * Clean, completely level Expo Bento tile with -6px hover lift,
 * soft shadow elevation, border highlight, 1.05 cover photo zoom,
 * shutter unmask entrance, bookmark `+ / ✓` toggle, and magnetic `↗` icon.
 */
export function ExpoCard({ spot, tileClass, onOpen }) {
  const { isInJourney } = useShowcase();
  const bookmarked = isInJourney(spot.id);
  const chapter = chapterByCategory[spot.category];
  const large = tileClass.includes('col-span-2') && tileClass.includes('row-span-2');
  const actionIconRef = useMagnetic({ strengthX: 9, strengthY: 9 });

  return (
    <article
      data-expo-card
      data-flip-id={spot.id}
      data-cursor="VIEW ↗"
      onPointerMove={handleCardPointerMove}
      onPointerLeave={handleCardPointerLeave}
      className={`group relative isolate overflow-hidden rounded-2xl border border-neutral-200/80 bg-ink text-white shadow-sm transition-[background-color,border-color,box-shadow] duration-300 ease-out hover:border-neutral-400/75 hover:shadow-[0_22px_48px_-22px_rgba(17,17,17,0.34)] active:scale-[0.985] dark:border-white/[0.09] dark:hover:border-white/25 dark:hover:shadow-[0_24px_54px_-20px_rgba(0,0,0,0.85)] ${tileClass}`}
    >
      <span aria-hidden="true" data-card-luminous-border className="luminous-card-border" />
      <span aria-hidden="true" data-card-luminous-sheen className="luminous-card-sheen" />
      <button
        type="button"
        data-cursor="VIEW ↗"
        onClick={() => onOpen(spot.id)}
        aria-label={`Open ${spot.name}, ${spot.district}`}
        className="relative block h-full w-full text-left"
      >
        {/* Clipped shutter photo window */}
        <span
          data-card-shutter
          className="pointer-events-none absolute inset-0 -z-10 block overflow-hidden rounded-2xl"
        >
          <span data-card-media className="absolute inset-x-0 -top-[10%] -bottom-[10%] block will-change-transform">
            <span data-card-shutter-img className="block h-full w-full will-change-transform">
              <SmartImage
                src={getImageSrc(spot.images.cover, 'card')}
                fallbackSrc={spot.images.cover}
                alt=""
                className="h-full w-full"
                imgClassName="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045]"
              />
            </span>
          </span>
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/15 to-transparent" />
        </span>

        {/* Single quiet top-left chapter stamp */}
        <span className="absolute top-2.5 left-2.5 z-20 inline-flex items-center rounded-lg border border-white/20 bg-black/50 px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.12em] text-white/95 uppercase backdrop-blur-sm sm:top-3 sm:left-3">
          {chapter?.number} · {spot.category}
        </span>

        {/* Quiet ↗ affordance on hover */}
        <span
          ref={actionIconRef}
          className="absolute top-2.5 right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-xl bg-[#FAF9F6] text-[#111111] opacity-0 shadow-sm transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 sm:top-3 sm:right-3"
        >
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            strokeWidth={2}
          />
        </span>

        {/* Clean lower editorial typography */}
        <span className="absolute inset-x-0 bottom-0 z-20 p-3 pr-14 sm:p-4 sm:pr-16">
          <span
            className={`block font-display leading-[1.12] font-bold tracking-[-0.02em] pb-[0.04em] ${
              large ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-base sm:text-lg'
            }`}
          >
            {spot.name}
          </span>
          <span className="mt-1 flex items-center gap-2 text-[11px] text-white/75 sm:text-xs">
            <span className="truncate">
              {spot.district} · {spot.division}
            </span>
            <LiveWeatherPill spot={spot} variant="expo" data-expo-weather={spot.id} />
          </span>
          {large && <span className="mt-2 hidden max-w-md text-sm text-white/80 sm:block">{spot.tagline}</span>}
        </span>
      </button>

      {/* Sibling Bookmark Toggle (+ / ✓) — quiet until hover unless saved */}
      <JourneyBookmarkButton
        spotId={spot.id}
        spotName={spot.name}
        tone="overlay"
        className={`absolute right-2.5 bottom-2.5 z-30 h-8 w-8 rounded-xl transition-opacity duration-200 sm:right-3 sm:bottom-3 ${
          bookmarked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
        }`}
      />
    </article>
  );
}
