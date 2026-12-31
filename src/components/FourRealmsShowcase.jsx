import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { CHAPTERS } from '@data';
import { useLiveWeather, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { getImageSrc, handleImageFallback } from '@utils';
import { MagneticWrap } from './MagneticWrap.jsx';
import { ArchitecturalRule } from './ui/ArchitecturalRule.jsx';

const REALMS_SPEC = [
  {
    chapterId: 'chapter-hills',
    category: 'Hills',
    number: '01',
    descriptor: 'HIGHLANDS',
    title: 'Hills',
    spotId: 'sajek-valley',
    bestSeason: 'Nov – Feb',
    description:
      'From the cloud ridges of Sajek to the limestone cascades of Bandarban, the eastern highlands rise into mist and stillness.',
  },
  {
    chapterId: 'chapter-sea',
    category: 'Sea',
    number: '02',
    descriptor: 'COASTLINE',
    title: 'Sea',
    spotId: 'coxs-bazar',
    bestSeason: 'Nov – Mar',
    description:
      "Unbroken golden surf along Cox's Bazar and the clear coral shallows of St. Martin's trace the edge of the Bay of Bengal.",
  },
  {
    chapterId: 'chapter-forest',
    category: 'Forest',
    number: '03',
    descriptor: 'BIOSPHERE',
    title: 'Forest',
    spotId: 'sundarbans',
    bestSeason: 'Nov – Feb',
    description:
      'Tidal mangrove labyrinths in the Sundarbans and the submerged canopy of Ratargul shelter the living delta in emerald quiet.',
  },
  {
    chapterId: 'chapter-heritage',
    category: 'Heritage',
    number: '04',
    descriptor: 'CHRONICLE',
    title: 'Heritage',
    spotId: 'paharpur-buddhist-vihara',
    fallbackSpotId: 'lalbagh-fort',
    bestSeason: 'Oct – Mar',
    description:
      'Ancient terracotta monasteries at Paharpur and Mughal garden citadels at Lalbagh carry twenty-three centuries of Bengal craft.',
  },
];

function RealmWeatherMeta({ spot, bestSeason }) {
  const { weather } = useLiveWeather(spot);
  const tempDisplay = Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C';

  return (
    <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-stone-300 uppercase tabular-nums">
      {bestSeason} · {tempDisplay}
    </p>
  );
}

/**
 * Museum-Grade Interactive "Four Realms of Bengal" Expanding Editorial Showcase:
 * - Desktop (`md+`): 4-column architectural accordion (`46%` active / `18%` spines) driven by smooth GSAP
 *   `flexGrow`, inner photo counter-zoom (`1.08 -> 1.0`), luminance shifts, and staggered bottom-left overlays.
 * - Mobile (`< 768px`): Clean vertical tap-to-expand editorial accordion with live Open-Meteo temperature metadata
 *   and zero horizontal overflow.
 * - Scroll Entrance: Staggered `ScrollTrigger` curtain mask (`clip-path: inset(12% 0% 0% 0%) -> none`, `y: 28 -> 0`).
 * - Strictly zero `skewY`, zero `skewX`, zero 3D card-tilt wobble, zero sparkles, and zero pulsing dots.
 */
export const FourRealmsShowcase = memo(function FourRealmsShowcase() {
  const { spots, viewMode, setViewMode, searchQuery, setSearchQuery } = useShowcase();
  const [activeIndex, setActiveIndex] = useState(0);

  const sectionRef = useRef(null);
  const desktopStageRef = useRef(null);
  const colRefs = useRef([]);
  const hasMountedTransitionRef = useRef(false);
  const jumpTimerRef = useRef(null);

  const realms = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    const chapterByCategory = Object.fromEntries(CHAPTERS.map((c) => [c.category, c]));
    const countsByCategory = spots.reduce((acc, s) => {
      acc[s.category] = (acc[s.category] || 0) + 1;
      return acc;
    }, {});

    return REALMS_SPEC.map((spec, idx) => {
      const chapter = chapterByCategory[spec.category];
      const spot =
        byId[spec.spotId] ??
        (spec.fallbackSpotId ? byId[spec.fallbackSpotId] : null) ??
        spots.find((s) => s.category === spec.category) ??
        spots[idx] ??
        spots[0];

      return {
        ...spec,
        chapterId: chapter?.id ?? spec.chapterId,
        count: countsByCategory[spec.category] ?? 12,
        spot,
      };
    }).filter((entry) => Boolean(entry.spot));
  }, [spots]);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    };
  }, []);

  const handleExploreChapter = (chapterId) => {
    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);

    const hadSearch = Boolean(searchQuery && searchQuery.trim().length > 0);
    if (hadSearch) setSearchQuery('');

    if (viewMode !== 'editorial' || hadSearch) {
      if (viewMode !== 'editorial') setViewMode('editorial');
      jumpTimerRef.current = window.setTimeout(() => {
        ScrollTrigger.refresh();
        scrollToTarget(`#${chapterId}`, { offset: -110 });
      }, 120);
      return;
    }

    scrollToTarget(`#${chapterId}`, { offset: -110 });
  };

  // Heavy-craft staggered ScrollTrigger curtain reveal + clean ScrollTrigger sync
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const rafId = window.requestAnimationFrame(() => ScrollTrigger.refresh());

    const ctx = gsap.context(() => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;

      const headerEls = section.querySelectorAll('[data-realms-header-reveal]');
      const titleLine = section.querySelector('[data-realms-title-line]');
      const titleMask = section.querySelector('[data-realms-mask]');
      const desktopStage = section.querySelector('[data-realms-desktop-stage]');
      if (headerEls.length > 0) {
        gsap.fromTo(
          headerEls,
          { y: 22, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.08,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 86%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      if (titleLine) {
        gsap.fromTo(
          titleLine,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.95,
            ease: 'power4.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            onComplete: () => {
              if (titleMask) titleMask.style.overflow = 'visible';
            },
            scrollTrigger: {
              trigger: section,
              start: 'top 86%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      // Editorial curtain unveil on Four Realms hero stage (desktop)
      if (desktopStage && window.innerWidth >= 768) {
        gsap.fromTo(
          desktopStage,
          { clipPath: 'inset(12% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.0,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: desktopStage,
              start: 'top 88%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      const isDesktop = window.innerWidth >= 768;
      const cards = Array.from(
        section.querySelectorAll(isDesktop ? '[data-realm-col]' : '[data-realm-mobile-card]')
      );

      if (cards.length > 0) {
        let cardsRevealed = false;

        gsap.set(cards, { y: 26, opacity: 0 });

        const revealCards = () => {
          if (cardsRevealed) return;
          cardsRevealed = true;

          gsap.to(cards, {
            y: 0,
            opacity: 1,
            duration: 0.75,
            stagger: 0.07,
            ease: 'expo.out',
            force3D: true,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          });
        };

        ScrollTrigger.create({
          trigger: section,
          start: 'top 84%',
          once: true,
          fastScrollEnd: true,
          onEnter: revealCards,
          onEnterBack: revealCards,
        });

        if (section.getBoundingClientRect().top < window.innerHeight * 0.92) {
          revealCards();
        }
      }
    }, sectionRef);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, []);

  // Desktop 4-column accordion GSAP flexGrow + photo counter-zoom + staggered overlay
  useEffect(() => {
    const stage = desktopStageRef.current;
    if (!stage) return undefined;

    const cols = colRefs.current.filter(Boolean);
    if (cols.length === 0) return undefined;

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const isInitial = !hasMountedTransitionRef.current;
    hasMountedTransitionRef.current = true;

    const ctx = gsap.context(() => {
      cols.forEach((col, idx) => {
        const isActive = idx === activeIndex;
        const img = col.querySelector('[data-realm-img]');
        const veil = col.querySelector('[data-realm-veil]');
        const scrim = col.querySelector('[data-realm-scrim]');
        const spine = col.querySelector('[data-realm-spine]');
        const staggers = col.querySelectorAll('[data-realm-stagger]');

        if (isInitial || reduce) {
          gsap.set(col, { flexGrow: isActive ? 2.555 : 1 });
          if (img) gsap.set(img, { scale: isActive ? 1 : 1.08, force3D: true });
          if (veil) gsap.set(veil, { opacity: isActive ? 0.16 : 0.56 });
          if (scrim) gsap.set(scrim, { opacity: isActive ? 1 : 0.25 });
          if (spine) gsap.set(spine, { opacity: isActive ? 0 : 1, y: isActive ? -10 : 0 });
          if (staggers.length > 0) {
            gsap.set(staggers, { opacity: isActive ? 1 : 0, y: isActive ? 0 : 10, force3D: true });
          }
          return;
        }

        gsap.to(col, {
          flexGrow: isActive ? 2.555 : 1,
          duration: 0.75,
          ease: 'power3.out',
          overwrite: 'auto',
        });

        if (img) {
          gsap.to(img, {
            scale: isActive ? 1 : 1.08,
            duration: 0.82,
            ease: 'power3.out',
            force3D: true,
            overwrite: 'auto',
          });
        }

        if (veil) {
          gsap.to(veil, {
            opacity: isActive ? 0.16 : 0.56,
            duration: 0.65,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }

        if (scrim) {
          gsap.to(scrim, {
            opacity: isActive ? 1 : 0.25,
            duration: 0.55,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }

        if (spine) {
          gsap.to(spine, {
            opacity: isActive ? 0 : 1,
            y: isActive ? -10 : 0,
            duration: isActive ? 0.25 : 0.42,
            delay: isActive ? 0 : 0.16,
            ease: 'power2.out',
            force3D: true,
            overwrite: 'auto',
          });
        }

        if (staggers.length > 0) {
          if (isActive) {
            gsap.fromTo(
              staggers,
              { y: 14, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.52,
                stagger: 0.05,
                delay: 0.12,
                ease: 'expo.out',
                force3D: true,
                overwrite: 'auto',
              }
            );
          } else {
            gsap.to(staggers, {
              opacity: 0,
              y: 8,
              duration: 0.18,
              ease: 'power2.in',
              force3D: true,
              overwrite: 'auto',
            });
          }
        }
      });
    }, desktopStageRef);

    return () => ctx.revert();
  }, [activeIndex]);

  return (
    <section
      id="realms"
      ref={sectionRef}
      data-four-realms
      aria-labelledby="four-realms-heading"
      className="relative bg-canvas py-24 text-ink transition-colors duration-300 dark:bg-[#090A0C] dark:text-[#F2EFE9] lg:py-32"
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
        {/* Swiss Asymmetric Header Grid */}
        <div className="mb-10 lg:mb-14">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-8">
            <div className="lg:col-span-6">
              <p
                data-realms-header-reveal
                className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/75 uppercase dark:text-[#9C978E] md:text-[11px]"
              >
                CURATED CHAPTERS · 04
              </p>
              <div
                data-realms-mask
                className="mt-3 overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]"
              >
                <h2
                  id="four-realms-heading"
                  data-realms-title-line
                  className="font-display leading-[1.15] font-bold tracking-[-0.025em] text-ink will-change-transform dark:text-[#F2EFE9]"
                  style={{ fontSize: 'clamp(2.5rem, 4.8vw, 4.75rem)' }}
                >
                  Four landscapes.{' '}
                  <span className="font-serif text-[1.12em] font-normal italic text-ink-soft dark:text-[#9C978E]">
                    One homeland.
                  </span>
                </h2>
              </div>
            </div>

            <div
              data-realms-header-reveal
              className="flex flex-col gap-3 lg:col-span-5 lg:col-start-8 lg:pb-1"
            >
              <p className="editorial-hanging max-w-md text-sm leading-relaxed text-ink-soft dark:text-[#9C978E] sm:text-[15px]">
                From cloud-wrapped eastern ridges and unbroken southern shores to tidal mangrove deltas and terracotta citadels.
              </p>
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/60 uppercase tabular-nums dark:text-[#9C978E]/70 md:text-[11px]">
                04 REALMS · {spots.length} PLACES
              </p>
            </div>
          </div>
          {/* [Micro-Craft #13] Architectural hairline drawing rule */}
          <ArchitecturalRule className="mt-8 bg-[var(--hairline-editorial)]" />
        </div>

        {/* DESKTOP (md+): 4-Column Architectural Expanding Editorial Accordion */}
        <div
          ref={desktopStageRef}
          data-realms-desktop-stage
          className="editorial-focus-grid hidden h-[72vh] min-h-[540px] max-h-[760px] w-full gap-1.5 overflow-hidden rounded-2xl border border-line bg-line p-1.5 dark:border-white/[0.09] dark:bg-white/[0.06] md:flex"
        >
          {realms.map((realm, idx) => {
            const isActive = idx === activeIndex;
            const photoUrl = getImageSrc(realm.spot.images?.cover ?? '', 'full');

            return (
              <div
                key={realm.chapterId}
                ref={(el) => {
                  colRefs.current[idx] = el;
                }}
                data-realm-col={idx}
                data-realm-active={isActive ? 'true' : 'false'}
                data-cursor="VIEW ↗"
                role="button"
                tabIndex={0}
                aria-expanded={isActive}
                aria-label={`${realm.number} ${realm.title} — ${realm.count} places`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveIndex(idx);
                  }
                }}
                style={{ flexBasis: 0, flexGrow: idx === 0 ? 2.555 : 1 }}
                className="editorial-focus-item group relative h-full cursor-pointer overflow-hidden rounded-xl bg-[#090A0C] text-left outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-inset"
              >
                {/* Full-bleed Realm Photograph */}
                <img
                  data-realm-img
                  src={photoUrl}
                  alt={realm.title}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onError={(e) => handleImageFallback(e, realm.spot.images?.cover)}
                  className="h-full w-full object-cover object-center will-change-transform"
                />

                {/* Smooth Luminance Shift Overlay */}
                <div
                  data-realm-veil
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[#0A0A0B]"
                />

                {/* [Graphic #13] Multi-stop exponential bottom scrim */}
                <div
                  data-realm-scrim
                  aria-hidden="true"
                  className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 h-[62%]"
                />

                {/* Inactive Spine Vertical Readout */}
                <div
                  data-realm-spine
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-7 z-20 flex flex-col items-center justify-end"
                >
                  <span className="font-mono text-[11px] font-medium tracking-[0.26em] whitespace-nowrap text-stone-200/95 uppercase [writing-mode:vertical-rl] rotate-180">
                    {realm.number} — {realm.title.toUpperCase()}
                  </span>
                  <span className="mt-4 h-7 w-px bg-white/30" />
                </div>

                {/* Expanded Panel Bottom-Left Overlay */}
                <div
                  data-realm-content
                  className={`absolute inset-x-0 bottom-0 z-30 overflow-hidden p-7 lg:p-9 ${
                    isActive ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <div className="w-[min(440px,36vw)] min-w-[290px]">
                    <p
                      data-realm-stagger
                      className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase tabular-nums sm:text-[11px]"
                    >
                      {realm.number} · {realm.descriptor} · {realm.count} PLACES
                    </p>

                    <h3
                      data-realm-stagger
                      className="mt-2.5 font-display text-4xl leading-[1.14] font-bold tracking-[-0.025em] text-white pb-[0.16em] -mb-[0.16em] lg:text-5xl"
                    >
                      {realm.title}
                    </h3>

                    <p
                      data-realm-stagger
                      className="editorial-hanging mt-2.5 text-sm leading-relaxed text-stone-200/90 lg:text-[15px]"
                    >
                      {realm.description}
                    </p>

                    <div data-realm-stagger className="mt-4">
                      <RealmWeatherMeta spot={realm.spot} bestSeason={realm.bestSeason} />
                    </div>

                    <div data-realm-stagger className="mt-6">
                      <MagneticWrap maxOffset={5}>
                        <button
                          type="button"
                          data-realm-explore={realm.chapterId}
                          data-cursor="magnetic"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExploreChapter(realm.chapterId);
                          }}
                          className="group/btn inline-flex h-10 items-center gap-2 rounded-xl bg-[#FAF9F6] px-4.5 text-xs font-semibold tracking-[0.02em] text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-[0.98]"
                        >
                          <span>Explore {realm.count} Places</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-1"
                            strokeWidth={1.25}
                          />
                        </button>
                      </MagneticWrap>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* MOBILE (< 768px): Clean Vertical Tap-to-Expand Editorial Accordion */}
        <div data-realms-mobile-stage className="space-y-3 md:hidden">
          {realms.map((realm, idx) => {
            const isActive = idx === activeIndex;
            const mobilePhotoUrl = getImageSrc(realm.spot.images?.cover ?? '', 'card');

            return (
              <div
                key={`mobile-${realm.chapterId}`}
                data-realm-mobile-card={idx}
                data-realm-active={isActive ? 'true' : 'false'}
                onTransitionEnd={(e) => {
                  if (e.propertyName === 'height') ScrollTrigger.refresh();
                }}
                className={`relative w-full overflow-hidden rounded-xl border border-line bg-[#090A0C] transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/[0.09] ${
                  isActive ? 'h-[410px]' : 'h-[88px]'
                }`}
              >
                <img
                  src={mobilePhotoUrl}
                  alt={realm.title}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onError={(e) => handleImageFallback(e, realm.spot.images?.cover)}
                  className={`absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out ${
                    isActive ? 'scale-100' : 'scale-105'
                  }`}
                />

                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                    isActive ? 'bg-[#0A0A0B]/20' : 'bg-[#0A0A0B]/68'
                  }`}
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[76%]"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(10, 10, 11, 0.92) 0%, rgba(10, 10, 11, 0.56) 55%, rgba(10, 10, 11, 0) 100%)',
                  }}
                />

                {/* Compact Tap Header Row (visible when collapsed) */}
                {!isActive && (
                  <button
                    type="button"
                    data-realm-mobile-toggle={idx}
                    aria-expanded="false"
                    onClick={() => setActiveIndex(idx)}
                    className="relative z-20 flex h-full w-full items-center justify-between px-5 text-left"
                  >
                    <span className="flex items-baseline gap-3">
                      <span className="font-mono text-[11px] font-medium tracking-[0.2em] text-stone-300 tabular-nums">
                        {realm.number}
                      </span>
                      <span className="font-display text-xl leading-[1.15] font-bold tracking-[-0.02em] text-white">
                        {realm.title}
                      </span>
                    </span>

                    <span className="flex items-center gap-2.5 font-mono text-[10px] font-medium tracking-[0.18em] text-stone-300 uppercase tabular-nums">
                      <span>{realm.count} PLACES</span>
                      <Plus className="h-3.5 w-3.5 text-stone-300" strokeWidth={1.25} />
                    </span>
                  </button>
                )}

                {/* Expanded Mobile Content */}
                {isActive && (
                  <div className="relative z-20 flex h-full flex-col justify-end p-5">
                    <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-stone-300 uppercase tabular-nums">
                      {realm.number} · {realm.descriptor} · {realm.count} PLACES
                    </p>

                    <h3 className="mt-2 font-display text-3xl leading-[1.12] font-bold tracking-[-0.03em] text-white pb-[0.16em] -mb-[0.16em]">
                      {realm.title}
                    </h3>

                    <p className="mt-2 text-xs leading-relaxed text-stone-200/90 sm:text-sm">
                      {realm.description}
                    </p>

                    <div className="mt-3">
                      <RealmWeatherMeta spot={realm.spot} bestSeason={realm.bestSeason} />
                    </div>

                    <div className="mt-4">
                      <button
                        type="button"
                        data-realm-mobile-explore={realm.chapterId}
                        onClick={() => handleExploreChapter(realm.chapterId)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FAF9F6] px-4.5 text-xs font-semibold text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-[0.98]"
                      >
                        <span>Explore {realm.count} Places</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.25} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
