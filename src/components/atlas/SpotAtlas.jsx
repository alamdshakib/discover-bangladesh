import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Crosshair, Route } from 'lucide-react';
import { CHAPTERS, SECTION_IDS } from '@data';
import { useShowcase, useTheme } from '@hooks';
import { gsap, MEDIA } from '@animations';
import { countByCategory, formatCoordinates, getImageSrc } from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { LiveWeatherPill } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';
import { CropMarks } from '../ui/CropMarks.jsx';
import { SectionErrorBoundary } from '../SectionErrorBoundary.jsx';

const BangladeshReliefMap3D = lazy(() =>
  import('../BangladeshReliefMap3D.jsx').then((m) => ({ default: m.BangladeshReliefMap3D }))
);

const chapterByCategory = Object.fromEntries(CHAPTERS.map((c) => [c.category, c]));

/**
 * Unified Coordinate Atlas of Bangladesh:
 * Left editorial preview column (chapter filters, live destination preview card with weather &
 * rolling coordinate odometer) paired directly with a 3D Topographic Relief Map using the
 * true GeoJSON silhouette and division borders of Bangladesh.
 */
export function SpotAtlas() {
  const { isDark } = useTheme();
  const {
    spots,
    openSpot,
    activeSpot,
    lightbox,
    tripFinderOpen,
    posterStudioOpen,
    journeySpots,
    journeyMetrics,
    routeMode,
    setRouteMode,
    routeFocusTick,
  } = useShowcase();
  const mapPaused = Boolean(activeSpot || lightbox || tripFinderOpen || posterStudioOpen);
  const [focusId, setFocusId] = useState(spots[0]?.id);
  const [category, setCategory] = useState(null);

  const sectionRef = useRef(null);
  const previewCardRef = useRef(null);
  const coordTextRef = useRef(null);
  const prevCoordsRef = useRef(spots[0]?.coordinates ?? { lat: 23.685, lng: 90.3563 });

  const focus = spots.find((s) => s.id === focusId) ?? spots[0];
  const counts = useMemo(() => countByCategory(spots), [spots]);
  const showJourneyRoute = routeMode && journeySpots.length >= 2;

  const selectSpot = useCallback((nextId) => {
    setFocusId((current) => (current === nextId ? current : nextId));
  }, []);

  const [prevRouteTick, setPrevRouteTick] = useState(routeFocusTick);
  if (routeFocusTick !== prevRouteTick) {
    setPrevRouteTick(routeFocusTick);
    if (routeFocusTick > 0) {
      setCategory(null);
      if (journeySpots[0]?.id) {
        setFocusId(journeySpots[0].id);
      }
    }
  }

  const handleSelectCategory = useCallback(
    (nextCategory) => {
      setCategory(nextCategory);
      if (nextCategory && focus?.category !== nextCategory) {
        const firstMatch = spots.find((s) => s.category === nextCategory);
        if (firstMatch) selectSpot(firstMatch.id);
      }
    },
    [focus?.category, spots, selectSpot]
  );

  // Animate left preview card transition & live rolling coordinate odometer
  useEffect(() => {
    if (!focus) return undefined;
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const fromCoords = prevCoordsRef.current;
    const toCoords = focus.coordinates;
    prevCoordsRef.current = toCoords;

    if (reduce) {
      if (coordTextRef.current) coordTextRef.current.textContent = formatCoordinates(toCoords);
      return undefined;
    }

    const ctx = gsap.context(() => {
      if (previewCardRef.current) {
        gsap.fromTo(
          previewCardRef.current,
          { y: 12, opacity: 0.45 },
          {
            y: 0,
            opacity: 1,
            duration: 0.4,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }
      if (coordTextRef.current) {
        const ticker = { lat: fromCoords.lat, lng: fromCoords.lng };
        gsap.to(ticker, {
          lat: toCoords.lat,
          lng: toCoords.lng,
          duration: 0.5,
          ease: 'power2.out',
          overwrite: 'auto',
          onUpdate: () => {
            if (coordTextRef.current) {
              coordTextRef.current.textContent = formatCoordinates({ lat: ticker.lat, lng: ticker.lng });
            }
          },
        });
      }
    });

    return () => ctx.revert();
  }, [focus]);

  // Architectural section entrance: hairline rule draw, editorial stagger, and 3D relief stage unveil
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(sectionRef);

    mm.add(MEDIA.motion, () => {
      const scope = sectionRef.current;
      if (!scope) return;

      const rule = scope.querySelector('[data-atlas-rule]');
      const titleMask = scope.querySelector('[data-atlas-title-mask]');
      const titleInner = scope.querySelector('[data-atlas-title-inner]');
      const reveals = scope.querySelectorAll('[data-atlas-reveal]');
      const mapStage = scope.querySelector('[data-atlas-map-stage]');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: scope,
          start: 'top 86%',
          once: true,
          fastScrollEnd: true,
        },
      });

      if (rule) {
        tl.fromTo(
          rule,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.85,
            ease: 'expo.out',
            transformOrigin: 'left center',
            immediateRender: false,
            clearProps: 'transform',
          },
          0
        );
      }

      if (titleInner) {
        tl.fromTo(
          titleInner,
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
          },
          0.04
        );
      }

      if (reveals.length > 0) {
        tl.fromTo(
          reveals,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.68,
            stagger: 0.05,
            ease: 'expo.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
          },
          0.06
        );
      }

      if (mapStage) {
        tl.fromTo(
          mapStage,
          { scale: 0.96, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.78,
            ease: 'expo.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
          },
          0.1
        );
      }
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id={SECTION_IDS.atlas}
      ref={sectionRef}
      aria-labelledby="atlas-title"
      data-atlas-theme={isDark ? 'dark' : 'light'}
      className="relative z-0 w-full scroll-mt-24 overflow-x-clip border-y border-[rgba(46,36,26,0.12)] bg-[#F4EDE2] py-24 text-[#1E1915] transition-colors duration-300 dark:border-white/10 dark:bg-[#090A0C] dark:text-[#F2EFE9] lg:py-32"
    >
      <div
        data-atlas-spotlight
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 dark:opacity-100"
        style={{
          background:
            'radial-gradient(ellipse at 65% 38%, rgba(242, 239, 233, 0.055), transparent 68%)',
        }}
      />
      <div className="relative z-10 mx-auto grid max-w-[1600px] gap-4 px-4 sm:px-8 lg:grid-cols-[1fr_1.18fr] lg:gap-5 lg:px-12">
        {/* Left theme-aware info & live preview column */}
        <div className="dark-top-rim flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC] p-5 transition-colors duration-300 dark:border-white/10 dark:bg-[#111317] sm:p-8 lg:p-10">
          <div className="flex flex-col">
            <div data-atlas-reveal className="flex flex-wrap items-center justify-between gap-2.5 will-change-transform">
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#61564A] uppercase dark:text-[#9C978E] md:text-[11px]">
                3D Topographic Relief Map
              </p>

              {journeySpots.length >= 2 && (
                <button
                  type="button"
                  data-atlas-route-toggle
                  data-cursor="magnetic"
                  aria-pressed={showJourneyRoute}
                  onClick={() => setRouteMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                    showJourneyRoute
                      ? 'border-[#2D5A3D] bg-[#2D5A3D] text-[#FAF5EC] dark:border-[#4C8C64] dark:bg-[#4C8C64] dark:text-[#090A0C]'
                      : 'border-[rgba(46,36,26,0.12)] bg-[#EAE0D0] text-[#1E1915] hover:border-[rgba(46,36,26,0.24)] hover:bg-[#E2D6C3] dark:border-white/12 dark:bg-[#181B21] dark:text-[#F2EFE9] dark:hover:border-white/30'
                  }`}
                >
                  <Route className="h-3 w-3" strokeWidth={1.25} />
                  <span>
                    Show my route · {journeySpots.length} · {journeyMetrics.totalKm} km
                  </span>
                </button>
              )}
            </div>

            <div data-atlas-rule aria-hidden="true" className="mt-4 h-px w-full origin-left bg-[rgba(46,36,26,0.12)] dark:bg-white/10" />

            <div
              data-atlas-title-mask
              className="mt-5 overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]"
            >
              <h2
                id="atlas-title"
                data-atlas-title-inner
                className="font-display leading-[1.14] font-bold tracking-[-0.025em] text-[#1E1915] will-change-transform dark:text-[#F2EFE9]"
                style={{ fontSize: 'clamp(2.5rem, 5vw, 5rem)' }}
              >
                Coordinate{' '}
                <span className="font-serif text-[1.1em] font-normal italic text-[#61564A] dark:text-[#9C978E]">Atlas</span>
              </h2>
            </div>
            <p
              data-atlas-reveal
              className="mt-3 max-w-md text-sm leading-relaxed text-[#61564A] will-change-transform dark:text-[#9C978E]"
            >
              All 48 destinations plotted on the sculpted terrain of Bangladesh — rising across the Chattogram Hill
              Tracts and Sylhet valleys before tapering south to the delta.
            </p>

            <div
              data-atlas-reveal
              className="mt-6 flex flex-wrap gap-2 will-change-transform"
              role="group"
              aria-label="Filter destinations by landscape"
            >
              <button
                type="button"
                data-atlas-filter="all"
                data-cursor="magnetic"
                aria-pressed={category === null}
                onClick={() => handleSelectCategory(null)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                  category === null
                    ? 'border-[#1E1915] bg-[#1E1915] text-[#FAF5EC] dark:border-[#F2EFE9] dark:bg-[#F2EFE9] dark:text-[#090A0C]'
                    : 'border-[rgba(46,36,26,0.12)] bg-[#EAE0D0] text-[#1E1915] hover:border-[rgba(46,36,26,0.24)] hover:bg-[#E2D6C3] dark:border-white/10 dark:bg-[#181B21] dark:text-[#F2EFE9] dark:hover:border-white/25'
                }`}
              >
                <span>All</span>
                <span className="opacity-50" aria-hidden="true">
                  ·
                </span>
                <span className="opacity-75">{spots.length}</span>
              </button>

              {CHAPTERS.map((chapter) => {
                const on = category === chapter.category;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    data-atlas-filter={chapter.category}
                    data-cursor="magnetic"
                    aria-pressed={on}
                    onClick={() => handleSelectCategory(on ? null : chapter.category)}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                      on
                        ? 'border-[#1E1915] bg-[#1E1915] text-[#FAF5EC] dark:border-[#F2EFE9] dark:bg-[#F2EFE9] dark:text-[#090A0C]'
                        : 'border-[rgba(46,36,26,0.12)] bg-[#EAE0D0] text-[#1E1915] hover:border-[rgba(46,36,26,0.24)] hover:bg-[#E2D6C3] dark:border-white/10 dark:bg-[#181B21] dark:text-[#F2EFE9] dark:hover:border-white/25'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: isDark ? chapter.accentLight : chapter.accent }}
                      aria-hidden="true"
                    />
                    <span>{chapter.title}</span>
                    <span className="opacity-50" aria-hidden="true">
                      ·
                    </span>
                    <span className="opacity-75">{counts[chapter.category] ?? 0}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {focus && (
            <div data-atlas-reveal className="will-change-transform">
              <div
                ref={previewCardRef}
                data-atlas-preview
                className="overflow-hidden rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC] transition-colors duration-300 will-change-transform dark:border-white/10 dark:bg-[#181B21]"
              >
                <div className="relative">
                  <SmartImage
                    src={getImageSrc(focus.images.cover, 'card')}
                    fallbackSrc={focus.images.cover}
                    alt={focus.name}
                    className="h-44 w-full sm:h-52"
                    imgClassName="editorial-film-photo h-full w-full object-cover"
                  />
                  {/* [Graphic #13] Calibrated multi-stop bottom scrim */}
                  <span aria-hidden="true" className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 h-16" />
                  <div className="pointer-events-none absolute top-3 right-3 z-10">
                    <LiveWeatherPill
                      spot={focus}
                      variant="atlas"
                      showLabel
                      data-atlas-weather={focus.id}
                      className="pointer-events-auto"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:p-5">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-[#61564A] uppercase dark:text-[#9C978E]">
                      {chapterByCategory[focus.category]?.number} · {focus.category}
                    </p>
                    <p className="mt-1 truncate font-display text-xl font-bold text-[#1E1915] dark:text-[#F2EFE9] sm:text-2xl">
                      {focus.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <JourneyBookmarkButton
                      spotId={focus.id}
                      spotName={focus.name}
                      tone={isDark ? 'overlay' : 'default'}
                    />
                    <button
                      type="button"
                      data-cursor="magnetic"
                      onClick={() => openSpot(focus.id)}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#1E1915] px-4 text-xs font-semibold text-[#FAF5EC] transition-colors duration-200 hover:bg-[#312922] active:scale-95 dark:bg-[#F2EFE9] dark:text-[#090A0C] dark:hover:bg-white"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.25} />
                    </button>
                  </div>
                </div>
                {/* [Graphic #17] Swiss 3-column hairline telemetry strip */}
                <div
                  data-atlas-spec-strip
                  className="grid grid-cols-3 divide-x divide-[rgba(46,36,26,0.12)] border-t border-[rgba(46,36,26,0.12)] bg-[#EAE0D0]/65 px-4 py-2.5 font-mono tabular-nums dark:divide-white/10 dark:border-white/10 dark:bg-[#111317]/70"
                >
                  <div className="min-w-0 pr-2.5">
                    <p className="text-[9.5px] tracking-[0.16em] text-[#61564A] uppercase dark:text-[#9C978E]">Division</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#1E1915] dark:text-[#F2EFE9]">{focus.division}</p>
                  </div>
                  <div className="min-w-0 px-2.5">
                    <p className="flex items-center gap-1 text-[9.5px] tracking-[0.16em] text-[#61564A] uppercase dark:text-[#9C978E]">
                      <Crosshair className="h-2.5 w-2.5 shrink-0" strokeWidth={1.25} />
                      <span>Coords</span>
                    </p>
                    <p ref={coordTextRef} className="mt-0.5 truncate text-[11px] font-medium text-[#1E1915] dark:text-[#F2EFE9]">
                      {formatCoordinates(focus.coordinates)}
                    </p>
                  </div>
                  <div className="min-w-0 pl-2.5">
                    <p className="text-[9.5px] tracking-[0.16em] text-[#61564A] uppercase dark:text-[#9C978E]">District</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#1E1915] dark:text-[#F2EFE9]">{focus.district}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right unified 3D Topographic Relief Map of Bangladesh (theme-aware Light & Dark) */}
        <div className="relative min-w-0 lg:h-full">
          {/* [Micro-Craft #8] Print-press corner crop marks framing the 3D relief map */}
          <CropMarks className="text-[#1E1915] dark:text-[#F2EFE9]" />
          <div
            data-atlas-map-stage
            className="dark-top-rim relative h-[480px] min-w-0 overflow-hidden rounded-2xl border border-[rgba(46,36,26,0.12)] bg-[#EFE7D9] p-2 transition-colors duration-300 will-change-transform dark:border-white/10 dark:bg-[#090A0C] sm:h-[580px] sm:p-3 lg:h-full lg:min-h-[680px]"
          >
            <SectionErrorBoundary
              title="3D Relief Map unavailable"
              description="Hardware graphics hit a temporary issue. Retry to rebuild the terrain scene."
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#EFE7D9] font-mono text-xs text-[#61564A] dark:bg-[#090A0C] dark:text-[#9C978E]">
                    Sculpting 3D relief map…
                  </div>
                }
              >
                <BangladeshReliefMap3D
                  spots={spots}
                  focusSpot={focus}
                  activeCategory={category}
                  isDark={isDark}
                  journeySpots={journeySpots}
                  showJourneyRoute={showJourneyRoute}
                  journeyMetrics={journeyMetrics}
                  routeFocusTick={routeFocusTick}
                  paused={mapPaused}
                  onSelectSpot={selectSpot}
                  onOpenSpot={openSpot}
                />
              </Suspense>
            </SectionErrorBoundary>
          </div>
        </div>
      </div>
    </section>
  );
}
