import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Crosshair, Route } from 'lucide-react';
import { CHAPTERS, SECTION_IDS } from '@data';
import { useShowcase, useTheme } from '@hooks';
import { gsap, MEDIA } from '@animations';
import { countByCategory, formatCoordinates, getImageSrc } from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { LiveWeatherPill } from '../ui/WeatherBadge.jsx';
import { JourneyBookmarkButton } from '../ui/JourneyBookmarkButton.jsx';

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
  const { spots, openSpot, journeySpots, journeyMetrics, routeMode, setRouteMode } = useShowcase();
  const { isDark } = useTheme();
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

  useEffect(() => {
    const onTourSpot = (e) => {
      const spotId = e?.detail?.spotId;
      if (!spotId) return;
      setRouteMode(false);
      setCategory(null);
      selectSpot(spotId);
    };
    window.addEventListener('db:tour-atlas-spot', onTourSpot);
    return () => window.removeEventListener('db:tour-atlas-spot', onTourSpot);
  }, [selectSpot, setRouteMode]);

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

      if (reveals.length > 0) {
        tl.fromTo(
          reveals,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.62,
            stagger: 0.055,
            ease: 'power3.out',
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
            ease: 'power3.out',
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
      className="relative z-0 mt-20 scroll-mt-24 overflow-x-clip px-3 sm:mt-28 sm:px-5"
    >
      <div className="mx-auto grid max-w-[1600px] gap-3 lg:grid-cols-[1fr_1.15fr] lg:gap-4">
        {/* Left info & live preview column */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-card p-5 transition-colors duration-300 dark:border-white/[0.09] dark:bg-[#111113] sm:p-8 lg:p-10">
          <div data-atlas-reveal className="flex flex-wrap items-center justify-between gap-2.5 will-change-transform">
            <p className="text-xs font-medium text-ink-soft dark:text-zinc-400">
              3D Topographic Relief Map
            </p>

            {journeySpots.length >= 2 && (
              <button
                type="button"
                data-atlas-route-toggle
                data-cursor="magnetic"
                aria-pressed={showJourneyRoute}
                onClick={() => setRouteMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                  showJourneyRoute
                    ? 'border-bd-green bg-bd-green text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-[#0A0A0B]'
                    : 'border-line bg-canvas text-ink hover:border-haze dark:border-white/10 dark:bg-[#0A0A0B] dark:text-stone-200 dark:hover:border-white/25'
                }`}
              >
                <Route className="h-3 w-3" strokeWidth={1.9} />
                <span>
                  Show my route · {journeySpots.length} · {journeyMetrics.totalKm} km
                </span>
              </button>
            )}
          </div>

          <div data-atlas-rule aria-hidden="true" className="mt-4 h-px w-full origin-left bg-line dark:bg-white/[0.08]" />

          <h2
            id="atlas-title"
            data-atlas-reveal
            className="mt-4 pb-[0.06em] font-display leading-[1.08] font-bold tracking-[-0.04em] text-ink transition-colors duration-300 will-change-transform dark:text-stone-100"
            style={{ fontSize: 'clamp(2rem, 5vw, 4.5rem)' }}
          >
            Coordinate Atlas
          </h2>
          <p
            data-atlas-reveal
            className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft transition-colors duration-300 will-change-transform dark:text-zinc-400"
          >
            All 48 destinations plotted on the sculpted terrain of Bangladesh — rising across the Chattogram Hill
            Tracts and Sylhet valleys before tapering south to the delta.
          </p>

          <div
            data-atlas-reveal
            className="mt-6 flex flex-wrap gap-1.5 will-change-transform"
            role="group"
            aria-label="Filter destinations by landscape"
          >
            <button
              type="button"
              data-atlas-filter="all"
              data-cursor="magnetic"
              aria-pressed={category === null}
              onClick={() => handleSelectCategory(null)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                category === null
                  ? 'border-ink bg-ink text-[#FAF9F6] dark:border-stone-100 dark:bg-stone-100 dark:text-[#0A0A0B]'
                  : 'border-line bg-white text-ink hover:border-haze dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/25'
              }`}
            >
              <span>All</span>
              <span className={category === null ? 'opacity-60' : 'text-mist'} aria-hidden="true">
                ·
              </span>
              <span className={category === null ? 'opacity-80' : 'text-mist'}>{spots.length}</span>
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
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors duration-200 active:scale-95 ${
                    on
                      ? 'border-ink bg-ink text-[#FAF9F6] dark:border-stone-100 dark:bg-stone-100 dark:text-[#0A0A0B]'
                      : 'border-line bg-white text-ink hover:border-haze dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/25'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${chapter.dotClass}`} aria-hidden="true" />
                  <span>{chapter.title}</span>
                  <span className={on ? 'opacity-60' : 'text-mist'} aria-hidden="true">
                    ·
                  </span>
                  <span className={on ? 'opacity-80' : 'text-mist'}>{counts[chapter.category] ?? 0}</span>
                </button>
              );
            })}
          </div>

          {focus && (
            <div data-atlas-reveal className="mt-6 will-change-transform lg:mt-auto">
              <div
                ref={previewCardRef}
                data-atlas-preview
                className="overflow-hidden rounded-2xl border border-line bg-canvas transition-colors duration-300 will-change-transform dark:border-white/[0.09] dark:bg-[#0A0A0B]"
              >
                <div className="relative">
                  <SmartImage
                    src={getImageSrc(focus.images.cover, 'card')}
                    fallbackSrc={focus.images.cover}
                    alt={focus.name}
                    className="h-44 w-full sm:h-56"
                    imgClassName="h-full w-full object-cover"
                  />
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
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-mist uppercase">
                      {chapterByCategory[focus.category]?.number} · {focus.category} · {focus.division}
                    </p>
                    <p className="mt-1 truncate font-display text-xl font-bold text-ink dark:text-stone-100 sm:text-2xl">
                      {focus.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-ink-soft tabular-nums dark:text-zinc-400">
                      <Crosshair className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                      <span ref={coordTextRef} className="truncate">
                        {formatCoordinates(focus.coordinates)}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <JourneyBookmarkButton spotId={focus.id} spotName={focus.name} />
                    <button
                      type="button"
                      data-cursor="magnetic"
                      onClick={() => openSpot(focus.id)}
                      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-semibold text-[#FAF9F6] transition-colors duration-200 hover:bg-neutral-800 active:scale-95 dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right unified 3D Topographic Relief Map of Bangladesh */}
        <div
          data-atlas-map-stage
          className="relative h-[480px] min-w-0 overflow-hidden rounded-2xl border border-line bg-[#F4F2EC] p-2 transition-colors duration-300 will-change-transform dark:border-white/[0.09] dark:bg-[#09090B] sm:h-[580px] sm:p-3 lg:h-[660px]"
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#F4F2EC] font-mono text-xs text-ink-soft dark:bg-[#09090B] dark:text-zinc-400">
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
              onSelectSpot={selectSpot}
              onOpenSpot={openSpot}
            />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
