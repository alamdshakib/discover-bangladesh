import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { formatCoordinates, getImageSrc } from '@utils';
import { SmartImage } from './ui/SmartImage.jsx';

const RIVERS_LIGHT_SPECS = [
  {
    spotId: 'tanguar-haor',
    number: '01',
    bengali: 'টাঙ্গুয়ার হাওর',
    poeticLine: 'Sky and wetland dissolve into one unbroken sheet of monsoon glass.',
  },
  {
    spotId: 'ratargul-swamp-forest',
    number: '02',
    bengali: 'রাতারগুল জলাবন',
    poeticLine: 'Wooden oars drift silently beneath a submerged emerald canopy.',
  },
  {
    spotId: 'bichanakandi',
    number: '03',
    bengali: 'বিছানাকান্দি',
    poeticLine: 'Glacial stream beds gather silver light beneath the Khasi ridges.',
  },
  {
    spotId: 'sundarbans',
    number: '04',
    bengali: 'সুন্দরবন',
    poeticLine: 'Tidal creeks braid the living delta into ancient coastal stillness.',
  },
  {
    spotId: 'sajek-valley',
    number: '05',
    bengali: 'সাজেক ভ্যালি',
    poeticLine: 'Morning clouds pool softly between terraced eastern crests.',
  },
  {
    spotId: 'coxs-bazar',
    number: '06',
    bengali: 'কক্সবাজার',
    poeticLine: 'Long amber tides run unbroken along the edge of Bengal.',
  },
  {
    spotId: 'saint-martins-island',
    number: '07',
    bengali: 'সেন্ট মার্টিন দ্বীপ',
    poeticLine: 'Coral shallows hold the last pale indigo of the southern sea.',
  },
];

/**
 * [Upgrade #3] Pinned Horizontal Scrollytelling Gallery — "Rivers & Light".
 * - Desktop (`md+`, non-reduced motion): Full-viewport ScrollTrigger pin translating a 7-plate
 *   panoramic track horizontally with subtle GPU-only inner photo parallax (`xPercent: -6 -> 6`),
 *   zero React setState on scroll, and clean `db:viewport-resize` refresh.
 * - Mobile (`< md`) & reduced motion: Native horizontal snap-scroll carousel.
 */
export const RiversAndLightGallery = memo(function RiversAndLightGallery() {
  const { spots, openSpot } = useShowcase();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const progressFillRef = useRef(null);
  const counterRef = useRef(null);

  const plates = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return RIVERS_LIGHT_SPECS.map((spec, idx) => ({
      ...spec,
      spot: byId[spec.spotId] ?? spots[idx] ?? spots[0],
    })).filter((p) => Boolean(p.spot));
  }, [spots]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track || plates.length === 0) return undefined;

    const mm = gsap.matchMedia(sectionRef);

    mm.add(
      {
        desktop: '(min-width: 768px)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { desktop, motion } = ctx.conditions;
        if (!desktop || !motion) return undefined;

        const getDistance = () => Math.max(0, track.scrollWidth - window.innerWidth + 64);

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: stage,
            start: 'top top',
            end: () => `+=${Math.max(900, getDistance() + 140)}`,
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = Math.max(0, Math.min(1, self.progress));
              if (progressFillRef.current) {
                progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
              }
              if (counterRef.current) {
                const activeIdx = Math.min(
                  plates.length,
                  Math.max(1, Math.round(p * (plates.length - 1)) + 1)
                );
                counterRef.current.textContent = `${String(activeIdx).padStart(2, '0')} / ${String(plates.length).padStart(2, '0')}`;
              }
            },
          },
        });

        tl.fromTo(
          track,
          { x: 0 },
          { x: () => -getDistance(), ease: 'none' },
          0
        );

        const innerPhotos = track.querySelectorAll('[data-rivers-parallax]');
        if (innerPhotos.length > 0) {
          tl.fromTo(
            innerPhotos,
            { xPercent: -6 },
            { xPercent: 6, ease: 'none' },
            0
          );
        }

        return undefined;
      }
    );

    const onViewportResize = () => ScrollTrigger.refresh();
    window.addEventListener('db:viewport-resize', onViewportResize);

    return () => {
      window.removeEventListener('db:viewport-resize', onViewportResize);
      mm.revert();
    };
  }, [plates.length]);

  if (plates.length === 0) return null;

  return (
    <section
      id="rivers-and-light"
      ref={sectionRef}
      data-rivers-gallery
      aria-labelledby="rivers-and-light-heading"
      className="relative w-full bg-canvas text-ink transition-colors duration-300 dark:bg-[#090A0C] dark:text-[#F2EFE9]"
    >
      <div
        ref={stageRef}
        data-rivers-stage
        className="flex w-full flex-col justify-between overflow-x-clip py-16 md:h-screen md:py-20 lg:py-24 motion-reduce:h-auto"
      >
        {/* Top Editorial Header */}
        <div className="mx-auto flex w-full max-w-[1600px] items-end justify-between gap-6 px-4 sm:px-8 lg:px-12">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/75 uppercase dark:text-[#9C978E] md:text-[11px]">
              HORIZONTAL PHOTO ESSAY · 07 PLATES
            </p>
            <h2
              id="rivers-and-light-heading"
              className="mt-2 pb-[0.12em] -mb-[0.12em] font-display leading-[1.12] font-bold tracking-[-0.025em] text-ink dark:text-[#F2EFE9]"
              style={{ fontSize: 'clamp(2.25rem, 4.6vw, 4.5rem)' }}
            >
              Rivers &amp;{' '}
              <span className="font-serif text-[1.12em] font-normal italic text-ink-soft dark:text-[#9C978E]">
                Light
              </span>
            </h2>
          </div>

          <div className="hidden items-baseline gap-3 sm:flex">
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-soft/60 uppercase dark:text-[#9C978E]/70">
              SCROLL TO GLIDE
            </span>
            <span
              ref={counterRef}
              data-rivers-counter
              className="font-mono text-sm font-semibold tracking-[0.14em] text-ink tabular-nums dark:text-[#F2EFE9]"
            >
              01 / {String(plates.length).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Horizontal Panoramic Track (pinned scrub on md+, native snap-scroll on mobile) */}
        <div className="no-scrollbar mt-8 flex w-full overflow-x-auto snap-x snap-mandatory md:mt-0 md:overflow-visible motion-reduce:overflow-x-auto">
          <div
            ref={trackRef}
            data-rivers-track
            className="flex w-max items-stretch gap-5 pr-6 pl-4 will-change-transform sm:gap-7 sm:pr-12 sm:pl-8 lg:gap-10 lg:pr-16 lg:pl-12"
          >
            {plates.map((plate) => {
              const { spot } = plate;
              return (
                <article
                  key={spot.id}
                  data-rivers-plate={plate.number}
                  className="group flex w-[82vw] max-w-[820px] shrink-0 snap-center flex-col md:w-[62vw] lg:w-[54vw]"
                >
                  <button
                    type="button"
                    data-cursor-circle="Open dossier"
                    onClick={() => openSpot(spot.id)}
                    aria-label={`Open ${spot.name} dossier`}
                    className="dark-top-rim relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-black/10 bg-[#090A0C] text-left dark:border-white/10"
                  >
                    <div
                      data-rivers-parallax
                      className="h-full w-full scale-[1.14] will-change-transform"
                    >
                      <SmartImage
                        src={getImageSrc(spot.images.cover, 'full')}
                        fallbackSrc={spot.images.cover}
                        alt={`${spot.name} — ${plate.poeticLine}`}
                        className="h-full w-full"
                        imgClassName="editorial-film-photo h-full w-full object-cover group-hover:scale-[1.038]"
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 h-2/5 opacity-70"
                    />
                    <span className="absolute right-3.5 bottom-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-[#090A0C]/75 text-[#F2EFE9] opacity-80 transition-opacity duration-300 group-hover:opacity-100">
                      <ArrowUpRight
                        className="h-4 w-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        strokeWidth={1.25}
                      />
                    </span>
                  </button>

                  {/* 2-line Archival Plate Caption */}
                  <div className="mt-4 flex flex-col gap-1.5 border-t border-hairline-editorial pt-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-ink-soft tabular-nums dark:text-[#9C978E]">
                          № {plate.number}
                        </span>
                        <h3 className="font-display text-lg leading-[1.2] font-bold tracking-[-0.02em] text-ink dark:text-[#F2EFE9] sm:text-xl">
                          {spot.name}
                        </h3>
                        <span
                          className="text-sm font-medium tracking-normal text-ink-soft dark:text-[#9C978E]"
                          style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
                        >
                          {plate.bengali}
                        </span>
                      </div>

                      <span className="font-mono text-[10px] tracking-[0.16em] text-ink-soft/75 uppercase tabular-nums dark:text-[#9C978E]">
                        {spot.division} · {formatCoordinates(spot.coordinates)}
                      </span>
                    </div>

                    <p className="editorial-hanging font-serif text-[17px] leading-[1.3] italic text-ink-soft dark:text-[#9C978E] sm:text-lg">
                      {plate.poeticLine}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Minimal Hairline Progress Indicator */}
        <div className="mx-auto mt-8 hidden w-full max-w-[1600px] items-center gap-4 px-4 md:mt-0 md:flex sm:px-8 lg:px-12 motion-reduce:hidden">
          <div className="h-px flex-1 overflow-hidden bg-hairline-editorial">
            <div
              ref={progressFillRef}
              data-rivers-progress
              className="h-full w-full origin-left scale-x-0 bg-ink will-change-transform dark:bg-[#F2EFE9]"
            />
          </div>
          <span className="shrink-0 font-mono text-[10px] tracking-[0.2em] text-ink-soft/70 uppercase tabular-nums dark:text-[#9C978E]">
            BENGAL DELTA · ESSAY
          </span>
        </div>
      </div>
    </section>
  );
});
