import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, LayoutGrid, List, RotateCcw } from 'lucide-react';
import { CHAPTERS, SECTION_IDS, SPOT_CATEGORIES } from '@data';
import { useActiveSection, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import {
  countByCategory,
  filterSpotsBySeasonVibe,
  groupByCategory,
  searchSpots,
  SEASON_FILTER_OPTIONS,
} from '@utils';
import { ChapterDock } from '../chapters/ChapterDock.jsx';
import { ChapterSection } from '../chapters/ChapterSection.jsx';
import { EditorialIntermission } from '../chapters/EditorialIntermission.jsx';
import { ExpoMatrix } from '../spots/ExpoMatrix.jsx';
import { IndexView } from '../IndexView.jsx';
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs.jsx';

const CHAPTER_IDS = CHAPTERS.map((c) => c.id);

const COLLECTION_VIEWS = [
  { mode: 'editorial', label: 'Editorial', icon: BookOpen },
  { mode: 'expo', label: 'Expo Bento', icon: LayoutGrid },
  { mode: 'index', label: 'Index', icon: List },
];

/**
 * Tri-view showcase: Editorial scrollytelling (default) ⇄ Expo Bento matrix ⇄ Swiss Floating-Photo Index,
 * equipped with interactive Season & Vibe filter bar, live search sync, sliding active pills,
 * live destination count badge, and clean ScrollTrigger refreshes on every view swap.
 */
export function Showcase() {
  const { spots, viewMode, setViewMode, searchQuery, setSearchQuery, openSpot, openTripFinder } = useShowcase();
  const requestedMode = viewMode || 'editorial';
  const [displayMode, setDisplayMode] = useState(requestedMode);
  const [seasonFilter, setSeasonFilter] = useState('all');

  const titleWords = useMemo(() => [String(spots.length), 'places,', 'four', 'chapters.'], [spots.length]);

  const headerRef = useRef(null);
  const countBadgeRef = useRef(null);
  const viewRef = useRef(null);
  const pendingTarget = useRef(null);
  const isFirstRender = useRef(true);
  const isFirstFilterRef = useRef(true);

  const filterCounts = useMemo(
    () =>
      Object.fromEntries(
        SEASON_FILTER_OPTIONS.map((opt) => [opt.key, filterSpotsBySeasonVibe(spots, opt.key).length])
      ),
    [spots]
  );

  const seasonFilteredSpots = useMemo(() => filterSpotsBySeasonVibe(spots, seasonFilter), [spots, seasonFilter]);
  const hasActiveSearch = Boolean(searchQuery && searchQuery.trim().length > 0);
  const filteredSpots = useMemo(
    () =>
      hasActiveSearch
        ? searchSpots(seasonFilteredSpots, searchQuery, seasonFilteredSpots.length)
        : seasonFilteredSpots,
    [seasonFilteredSpots, searchQuery, hasActiveSearch]
  );
  const isAnyFilterActive = seasonFilter !== 'all' || hasActiveSearch;

  const grouped = useMemo(() => groupByCategory(filteredSpots, SPOT_CATEGORIES), [filteredSpots]);
  const counts = useMemo(() => countByCategory(filteredSpots), [filteredSpots]);
  const visibleChapters = useMemo(
    () => CHAPTERS.filter((chapter) => (grouped[chapter.category]?.length ?? 0) > 0),
    [grouped]
  );
  const visibleChapterIds = useMemo(() => visibleChapters.map((c) => c.id), [visibleChapters]);
  // [Micro-Craft #7] Global museum specimen figure numbers (01..48)
  const spotNumberById = useMemo(
    () => Object.fromEntries(spots.map((s, i) => [s.id, String(i + 1).padStart(2, '0')])),
    [spots]
  );
  const showIntermission =
    visibleChapterIds.includes('chapter-sea') && visibleChapterIds.includes('chapter-forest');
  const activeChapter = useActiveSection(visibleChapterIds.length ? visibleChapterIds : CHAPTER_IDS, {
    enabled: displayMode === 'editorial',
  });

  // Bidirectional masked word reveal + continuous scrubbed horizontal & tracking parallax
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(headerRef);

    mm.add(MEDIA.motion, () => {
      const headerEl = headerRef.current;
      if (!headerEl) return;

      const words = headerEl.querySelectorAll('[data-showcase-word]');
      const eyebrow = headerEl.querySelector('[data-showcase-eyebrow]');
      const title = headerEl.querySelector('[data-showcase-title]');

      if (words.length > 0) {
        const wordMasks = headerEl.querySelectorAll('[data-showcase-mask]');
        gsap.fromTo(
          words,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.78,
            stagger: 0.06,
            ease: 'power4.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            onComplete: () => {
              wordMasks.forEach((el) => {
                el.style.overflow = 'visible';
              });
            },
            scrollTrigger: {
              trigger: headerEl,
              start: 'top 88%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      const scrubTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: headerEl,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.8,
        },
      });

      if (eyebrow) {
        scrubTl.fromTo(eyebrow, { x: 0 }, { x: 24, immediateRender: false }, 0);
      }
      if (title) {
        scrubTl.fromTo(
          title,
          { x: 18, letterSpacing: '-0.03em' },
          { x: 0, letterSpacing: '-0.015em', immediateRender: false },
          0
        );
      }
    });

    return () => mm.revert();
  }, []);

  // Smooth container transition + ScrollTrigger refresh + live count pop when seasonFilter or searchQuery changes
  useLayoutEffect(() => {
    if (isFirstFilterRef.current) {
      isFirstFilterRef.current = false;
      return undefined;
    }

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (!reduce && countBadgeRef.current) {
      gsap.fromTo(
        countBadgeRef.current,
        { y: -6, opacity: 0.35 },
        { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }

    if (!reduce && viewRef.current) {
      gsap.fromTo(
        viewRef.current,
        { y: 14, opacity: 0.45 },
        {
          y: 0,
          opacity: 1,
          duration: 0.38,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    }

    const refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    const countEl = countBadgeRef.current;
    const viewEl = viewRef.current;
    return () => {
      window.cancelAnimationFrame(refreshRaf);
      if (countEl) gsap.killTweensOf(countEl);
      if (viewEl) gsap.killTweensOf(viewEl);
    };
  }, [seasonFilter, searchQuery]);

  // Morph out current view cleanly, then swap (`Editorial` ⇄ `Expo Bento` ⇄ `Index`).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return undefined;
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;

    if (requestedMode === displayMode) {
      // [Graphic #15] Crisp vertical curtain reveal on view switch
      const tween = reduce
        ? gsap.to(view, {
            opacity: 1,
            duration: 0,
            clearProps: 'clipPath,transform,opacity',
            overwrite: true,
            onComplete: () => ScrollTrigger.refresh(),
          })
        : gsap.fromTo(
            view,
            { clipPath: 'inset(5% 0% 0% 0%)', opacity: 0.35, scale: 1.015 },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              opacity: 1,
              scale: 1,
              duration: 0.55,
              ease: 'power3.out',
              clearProps: 'clipPath,transform,opacity',
              overwrite: true,
              onComplete: () => ScrollTrigger.refresh(),
            }
          );
      return () => tween.kill();
    }

    const tween = gsap.to(view, {
      opacity: 0,
      y: 18,
      scale: 0.985,
      duration: reduce ? 0 : 0.22,
      ease: 'power2.in',
      overwrite: true,
      onComplete: () => setDisplayMode(requestedMode),
    });
    return () => tween.kill();
  }, [requestedMode, displayMode]);

  // After a view swap: scroll to target cleanly and recompute all ScrollTriggers.
  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent('db:view-rendered', { detail: { mode: displayMode } }));

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return undefined;
    }

    const target = pendingTarget.current ?? `#${SECTION_IDS.showcase}`;
    const isChapter = Boolean(pendingTarget.current);
    pendingTarget.current = null;
    const element = document.querySelector(target);
    const alreadyPast = element ? element.getBoundingClientRect().top < 0 : false;
    scrollToTarget(target, { offset: isChapter ? -148 : -88, immediate: alreadyPast });

    const refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    const settleTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
    return () => {
      window.cancelAnimationFrame(refreshRaf);
      window.clearTimeout(settleTimer);
    };
  }, [displayMode]);

  const jumpToChapter = (chapter) => {
    if (requestedMode !== 'editorial' || displayMode !== 'editorial') {
      pendingTarget.current = `#${chapter.id}`;
      setViewMode('editorial');
      return;
    }
    scrollToTarget(`#${chapter.id}`, { offset: -148 });
  };

  const resetAllFilters = () => {
    setSeasonFilter('all');
    setSearchQuery('');
  };

  return (
    <section id={SECTION_IDS.showcase} aria-label="Destinations" className="relative mt-4 scroll-mt-24 sm:mt-8">
      <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
        <div
          ref={headerRef}
          className="flex flex-col gap-5 overflow-x-clip px-1 pb-5 sm:px-3 lg:flex-row lg:items-end lg:justify-between lg:pb-6"
        >
          <div className="px-1">
            <p
              data-showcase-eyebrow
              className="text-xs font-medium text-ink-soft will-change-transform dark:text-zinc-400"
            >
              The collection
            </p>
            <h2
              data-showcase-title
              className="mt-2 font-display leading-[1.15] font-bold tracking-[-0.025em] text-ink transition-colors duration-300 will-change-transform dark:text-stone-100"
              style={{ fontSize: 'clamp(2.4rem, 6vw, 5.25rem)' }}
            >
              {titleWords.map((word, idx) => (
                <span
                  key={`${word}-${idx}`}
                  data-showcase-mask
                  className="inline-block overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.14em] -my-[0.14em] align-bottom"
                >
                  <span data-showcase-word className="inline-block will-change-transform">
                    {word}
                    {idx < titleWords.length - 1 ? '\u00A0' : ''}
                  </span>
                </span>
              ))}
            </h2>
          </div>

          {/* 3-Way shadcn Tabs View Switcher (`Editorial` | `Expo Bento` | `Index`) */}
          <Tabs value={requestedMode} onValueChange={setViewMode} className="w-full shrink-0 sm:w-auto">
            <TabsList
              aria-label="Showcase view"
              data-showcase-view-toggle
              className="w-full p-1 sm:w-auto"
            >
              {COLLECTION_VIEWS.map(({ mode, label, icon: Icon }) => (
                <TabsTrigger
                  key={mode}
                  value={mode}
                  data-collection-view={mode}
                  data-cursor="magnetic"
                  className="flex-1 gap-1.5 px-3 py-2 text-xs sm:flex-none sm:px-4 sm:text-sm"
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.25} aria-hidden="true" />
                  <span>{label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {/* Clean shadcn Tabs Season Filter Bar + Live Count */}
        <div
          data-season-filter-bar
          className="mb-5 flex flex-col gap-3 px-1 sm:mb-6 sm:px-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <Tabs value={seasonFilter} onValueChange={setSeasonFilter} className="max-w-full">
            <TabsList
              aria-label="Filter destinations by season and vibe"
              className="no-scrollbar max-w-full justify-start overflow-x-auto p-1"
            >
              {SEASON_FILTER_OPTIONS.map((option) => {
                const count = filterCounts[option.key] ?? 0;
                return (
                  <TabsTrigger
                    key={option.key}
                    value={option.key}
                    data-season-tab={option.key}
                    data-cursor="magnetic"
                    className="group shrink-0 gap-1.5 px-3 py-1.5 text-xs sm:text-[13px]"
                  >
                    <span>{option.key === 'all' ? `${option.label} (${spots.length})` : option.label}</span>
                    {option.key !== 'all' && (
                      <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft tabular-nums group-data-[state=active]:bg-white/20 group-data-[state=active]:text-inherit dark:bg-white/10 dark:text-zinc-300 dark:group-data-[state=active]:bg-black/15">
                        {count}
                      </span>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start lg:justify-end">
            <button
              type="button"
              data-open-trip-finder
              data-cursor="magnetic"
              onClick={openTripFinder}
              className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-[#EAE0D0] px-3.5 text-xs font-medium text-ink transition-colors hover:border-haze hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-[#111113] dark:text-stone-100 dark:hover:border-white/25"
            >
              <span>Find My Trip</span>
              <span aria-hidden="true" className="text-ink-soft transition-transform group-hover:translate-x-0.5 dark:text-zinc-400">
                →
              </span>
            </button>

            <span
              ref={countBadgeRef}
              data-showcase-count
              aria-live="polite"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-[#FAF5EC] px-3.5 text-xs font-medium text-ink-soft tabular-nums transition-colors duration-300 will-change-transform dark:border-white/10 dark:bg-[#111113] dark:text-zinc-400"
            >
              <span
                className="h-1.5 w-1.5 rounded-full transition-colors duration-500"
                style={{ backgroundColor: 'var(--chapter-accent, #14532d)' }}
                aria-hidden="true"
              />
              <span>
                Showing <strong className="font-semibold text-ink dark:text-stone-100">{filteredSpots.length}</strong> of{' '}
                {spots.length} destinations
              </span>
            </span>

            {isAnyFilterActive && (
              <button
                type="button"
                data-cursor="magnetic"
                onClick={resetAllFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-[#EAE0D0] px-3 text-xs font-semibold text-ink transition hover:border-haze hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-[#111113] dark:text-slate-100 dark:hover:border-white/25"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2.2} />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <ChapterDock
        chapters={visibleChapters.length > 0 ? visibleChapters : CHAPTERS}
        counts={counts}
        activeId={activeChapter}
        viewMode={displayMode}
        onJump={jumpToChapter}
        onTop={() => scrollToTarget(0, { offset: 0 })}
      />

      <div ref={viewRef} className="mt-8 w-full sm:mt-12">
        {displayMode === 'editorial' ? (
          visibleChapters.length > 0 ? (
            <div className="flex flex-col gap-20 sm:gap-24 lg:gap-32">
              {visibleChapters.map((chapter) => (
                <Fragment key={chapter.id}>
                  <ChapterSection
                    chapter={chapter}
                    spots={grouped[chapter.category]}
                    isFiltered={isAnyFilterActive}
                    spotNumberById={spotNumberById}
                    onOpen={openSpot}
                  />
                  {/* [Micro-Craft #12] Serene pull-quote intermission between Sea & Forest */}
                  {chapter.id === 'chapter-sea' && showIntermission && <EditorialIntermission />}
                </Fragment>
              ))}
            </div>
          ) : (
            <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-haze bg-card px-6 py-16 text-center transition-colors duration-300 dark:border-white/15 dark:bg-[#111317]">
                <p className="font-display text-xl font-bold text-ink dark:text-[#F2EFE9]">
                  No destinations match this search &amp; season filter
                </p>
                <button
                  type="button"
                  data-cursor="magnetic"
                  onClick={resetAllFilters}
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-[#FAF5EC] transition-colors hover:bg-[#312922] active:scale-95 dark:bg-[#F2EFE9] dark:text-[#090A0C]"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={2} />
                  Reset filters
                </button>
              </div>
            </div>
          )
        ) : displayMode === 'expo' ? (
          <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
            <ExpoMatrix spots={filteredSpots} isSeasonFiltered={isAnyFilterActive} onOpen={openSpot} />
          </div>
        ) : (
          <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
            <IndexView
              spots={filteredSpots}
              totalCount={spots.length}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onResetAll={resetAllFilters}
              onOpen={openSpot}
            />
          </div>
        )}
      </div>
    </section>
  );
}
