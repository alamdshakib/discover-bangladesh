import { memo, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useShowcase } from '@hooks';
import { getImageSrc, handleImageFallback } from '@utils';

const HERITAGE_ERAS = [
  {
    id: 'mahasthangarh-era',
    date: '3rd Century BCE',
    title: 'Mahasthangarh',
    bengali: 'মহাস্থানগড়',
    provenance: 'Bogura · Pundranagara',
    spotId: 'mahasthangarh',
  },
  {
    id: 'paharpur-era',
    date: '8th Century CE',
    title: 'Paharpur Mahavihara',
    bengali: 'পাহাড়পুর',
    provenance: 'Naogaon · Pala Empire',
    spotId: 'paharpur-buddhist-vihara',
  },
  {
    id: 'sixty-dome-era',
    date: '15th Century CE',
    title: 'Sixty Dome Mosque',
    bengali: 'ষাট গম্বুজ মসজিদ',
    provenance: 'Bagerhat · Bengal Sultanate',
    spotId: 'sixty-dome-mosque',
  },
  {
    id: 'kantajew-era',
    date: '18th Century CE',
    title: 'Kantajew Temple',
    bengali: 'কান্তজিউ মন্দির',
    provenance: 'Dinajpur · Navaratna Terracotta',
    imageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Kantajew_Temple%2C_Dinajpur.jpg/960px-Kantajew_Temple%2C_Dinajpur.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    fallbackSpotId: 'puthia-temple-complex',
  },
  {
    id: 'sangsad-era',
    date: '1982 CE',
    title: 'Jatiya Sangsad Bhaban',
    bengali: 'জাতীয় সংসদ ভবন',
    provenance: 'Dhaka · Louis Kahn',
    imageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Jatiya_Sangsad_Bhaban%2C_Dhaka%2C_Bangladesh.jpg/960px-Jatiya_Sangsad_Bhaban%2C_Dhaka%2C_Bangladesh.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    fallbackSpotId: 'curzon-hall',
  },
];

/**
 * On-Page "2,300 Years of Bengal" Architectural Timeline strip inside Chapter 04 Heritage.
 * Crisp 1px architectural rail, subtle Terracotta (#A84B31) ticks, Instrument Serif dates,
 * Bengali subtitles, and compact archival thumbnails — zero noise/grain overlays.
 */
export const HeritageTimeline = memo(function HeritageTimeline({ onOpen }) {
  const { spots } = useShowcase();

  const eras = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return HERITAGE_ERAS.map((era) => {
      const linkedSpot = era.spotId ? (byId[era.spotId] ?? null) : null;
      const fallbackSpot = era.fallbackSpotId ? (byId[era.fallbackSpotId] ?? null) : null;
      const rawImg = linkedSpot?.images?.cover ?? era.imageUrl ?? fallbackSpot?.images?.cover ?? '';
      return {
        ...era,
        linkedSpot,
        imgSrc: getImageSrc(rawImg, 'thumb'),
        fallbackSrc: fallbackSpot?.images?.cover ?? rawImg,
      };
    });
  }, [spots]);

  return (
    <section
      data-heritage-timeline
      aria-labelledby="heritage-timeline-heading"
      className="dark-top-rim mt-6 rounded-2xl border border-hairline-editorial bg-card/75 p-5 dark:bg-[#111317] sm:mt-8 sm:p-7 lg:p-8"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 border-b border-hairline-editorial pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#A84B31] uppercase dark:text-[#D47256]">
            CHRONOLOGICAL MONOGRAPH · 05 ERAS
          </p>
          <h3
            id="heritage-timeline-heading"
            className="mt-1.5 pb-[0.12em] -mb-[0.12em] font-display leading-[1.14] font-bold tracking-[-0.025em] text-ink dark:text-[#F2EFE9]"
            style={{ fontSize: 'clamp(1.6rem, 3vw, 2.5rem)' }}
          >
            2,300 Years of{' '}
            <span className="font-serif text-[1.1em] font-normal italic text-[#A84B31] dark:text-[#D47256]">
              Bengal
            </span>
          </h3>
        </div>
        <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase tabular-nums dark:text-[#9C978E]">
          3RD C. BCE — 1982 CE
        </p>
      </div>

      {/* 5-Era Horizontal Architectural Rail */}
      <div className="relative mt-7">
        {/* Crisp 1px continuous rail across desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[9px] right-4 left-4 hidden h-px bg-[#A84B31]/30 dark:bg-[#D47256]/30 lg:block"
        />

        <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
          {eras.map((era, idx) => {
            const interactive = Boolean(era.linkedSpot && onOpen);
            const CardTag = interactive ? 'button' : 'div';
            const cardProps = interactive
              ? {
                  type: 'button',
                  onClick: () => onOpen(era.linkedSpot.id),
                  'data-cursor': 'explore',
                  'aria-label': `Open ${era.title} dossier (${era.date})`,
                }
              : {};

            return (
              <li key={era.id} data-heritage-era={era.id} className="relative flex flex-col">
                {/* Terracotta Tick & Node */}
                <div className="mb-3 flex items-center gap-2 lg:mb-4 lg:flex-col lg:items-start lg:gap-0">
                  <span
                    aria-hidden="true"
                    className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#A84B31]/40 bg-canvas dark:border-[#D47256]/45 dark:bg-[#111317]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#A84B31] dark:bg-[#D47256]" />
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden h-3 w-px bg-[#A84B31]/35 dark:bg-[#D47256]/35 lg:ml-[9.5px] lg:block"
                  />
                  <span className="font-mono text-[10px] tracking-[0.16em] text-ink-soft/70 uppercase tabular-nums dark:text-[#9C978E]/75 lg:hidden">
                    0{idx + 1}
                  </span>
                </div>

                <CardTag
                  {...cardProps}
                  className={`group flex h-full flex-col rounded-xl border border-hairline-editorial bg-canvas/80 p-3 text-left transition-colors dark:bg-[#181B21]/80 ${
                    interactive ? 'cursor-pointer hover:border-[#A84B31]/55 dark:hover:border-[#D47256]/55' : ''
                  }`}
                >
                  {/* Instrument Serif Date */}
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif text-lg leading-[1.2] italic text-[#A84B31] tabular-nums dark:text-[#D47256] sm:text-xl">
                      {era.date}
                    </span>
                    {interactive && (
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-ink-soft transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#A84B31] dark:text-[#9C978E] dark:group-hover:text-[#D47256]"
                        strokeWidth={1.25}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  {/* Compact Archival Thumbnail */}
                  <div className="mt-2.5 aspect-[16/10] w-full overflow-hidden rounded-lg border border-hairline-editorial bg-[#090A0C] dark:border-white/10">
                    <img
                      src={era.imgSrc}
                      alt={`${era.title} (${era.date})`}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => handleImageFallback(e, era.fallbackSrc)}
                      className="editorial-film-photo h-full w-full object-cover object-center group-hover:scale-[1.04]"
                    />
                  </div>

                  {/* Title & Bengali Subtitle */}
                  <h4 className="mt-3 font-display text-sm leading-[1.2] font-bold tracking-[-0.015em] text-ink dark:text-[#F2EFE9]">
                    {era.title}
                  </h4>
                  <p
                    className="mt-0.5 text-xs leading-[1.35] font-medium tracking-normal text-ink-soft dark:text-[#C8C3B9]"
                    style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
                  >
                    {era.bengali}
                  </p>
                  <p className="mt-auto pt-2 font-mono text-[9.5px] tracking-[0.12em] text-ink-soft/75 uppercase dark:text-[#9C978E]">
                    {era.provenance}
                  </p>
                </CardTag>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
});
