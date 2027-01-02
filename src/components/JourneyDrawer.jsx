import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Link2,
  Map as MapIcon,
  Route,
  Trash2,
  X,
} from 'lucide-react';
import { useScrollLock, useShowcase } from '@hooks';
import { gsap, MEDIA } from '@animations';
import { getImageSrc, handleImageFallback } from '@utils';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from './ui/sheet.jsx';
import { MagneticWrap } from './MagneticWrap.jsx';
import { RouteElevationVisualizer } from './RouteElevationVisualizer.jsx';
import { SectionErrorBoundary } from './SectionErrorBoundary.jsx';

function JourneySheet({ open, onOpenChange }) {
  const {
    journeySpots,
    journeyMetrics,
    addManyToJourney,
    moveJourneySpot,
    removeJourneySpot,
    clearJourney,
    openSpot,
    visualizeJourneyOnMap,
  } = useShowcase();

  const [copied, setCopied] = useState(false);
  const copyBtnRef = useRef(null);
  const copyTimerRef = useRef(null);
  const contentRef = useRef(null);
  const closingToMapRef = useRef(false);

  useScrollLock(open);

  const handleVisualizeOnMap = () => {
    closingToMapRef.current = true;
    visualizeJourneyOnMap();
  };

  useLayoutEffect(() => {
    if (!open || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;
    let ctx = null;
    const rafId = window.requestAnimationFrame(() => {
      const scope = contentRef.current;
      if (!scope) return;
      ctx = gsap.context(() => {
        const items = scope.querySelectorAll('[data-journey-stagger]');
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { x: 16, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.45,
            stagger: 0.04,
            delay: 0.06,
            ease: 'expo.out',
            clearProps: 'transform,opacity',
          }
        );
      }, scope);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx?.revert();
    };
  }, [open]);

  useLayoutEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyLink = async () => {
    const url = new URL(window.location.href);
    if (journeySpots.length > 0) {
      url.searchParams.set('trip', journeySpots.map((s) => s.id).join(','));
    }
    const shareUrl = url.toString();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
    } catch {
      // Fallback silent catch if clipboard permission is blocked in non-HTTPS contexts
    }

    setCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);

    if (copyBtnRef.current && !window.matchMedia(MEDIA.reduceMotion).matches) {
      gsap.fromTo(
        copyBtnRef.current,
        { scale: 0.96 },
        { scale: 1, duration: 0.3, ease: 'power2.out', clearProps: 'transform' }
      );
    }
  };

  const stopCount = journeySpots.length;

  const hasHigherOverlay = () =>
    Boolean(
      document.querySelector(
        '[data-command-palette], [data-presenter-legend], [data-spot-detail], [data-poster-studio], [data-trip-finder], [data-cinema-lightbox]'
      )
    );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        ref={contentRef}
        data-journey-drawer
        side="right"
        showCloseButton={false}
        onEscapeKeyDown={(e) => {
          if (hasHigherOverlay()) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (hasHigherOverlay()) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (hasHigherOverlay()) e.preventDefault();
        }}
        onFocusOutside={(e) => {
          if (hasHigherOverlay()) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          if (closingToMapRef.current) {
            e.preventDefault();
            closingToMapRef.current = false;
          }
        }}
        className="w-full max-w-md border-l border-line bg-[#FAF5EC] p-0 dark:border-white/[0.09] dark:bg-[#0A0A0B] sm:max-w-[500px]"
      >
        {/* Sheet Header */}
        <SheetHeader
          data-journey-stagger
          className="flex-row items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4 dark:border-white/[0.09] sm:px-6"
        >
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-bd-green dark:text-emerald-400">
              <Compass className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
              Custom itinerary
            </p>
            <SheetTitle className="mt-1 font-display text-2xl font-bold tracking-tight text-ink dark:text-stone-100">
              My Journey
            </SheetTitle>
            <SheetDescription className="mt-0.5 text-xs font-medium text-ink-soft tabular-nums dark:text-zinc-400">
              {stopCount} {stopCount === 1 ? 'stop selected' : 'stops selected'}
              {stopCount >= 2 ? ` · ${journeyMetrics.totalKm} km total flight distance` : ' · Add 1 more stop to plot route'}
            </SheetDescription>
          </div>

          <div className="flex items-center gap-2">
            {stopCount > 0 && (
              <button
                type="button"
                data-journey-clear
                data-cursor="magnetic"
                onClick={clearJourney}
                aria-label="Clear all stops"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-[#EAE0D0] px-2.5 text-xs font-medium text-ink-soft transition-colors hover:border-bd-red/40 hover:bg-[#E2D6C3] hover:text-bd-red active:scale-95 dark:border-white/10 dark:bg-[#111113] dark:text-zinc-300"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                Clear
              </button>
            )}
            <button
              type="button"
              data-journey-drawer-close
              data-cursor="magnetic"
              onClick={() => onOpenChange(false)}
              aria-label="Close My Journey drawer"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-[#EAE0D0] text-ink transition-colors hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-[#111113] dark:text-stone-100"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </SheetHeader>

        {/* Ordered Stops List with Live Haversine Leg Distances */}
        <div
          data-journey-stagger
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
        >
          {stopCount === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-[#EAE0D0] text-mist dark:border-white/10 dark:bg-[#111113]">
                <Route className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-4 font-display text-lg font-semibold text-ink dark:text-stone-100">No stops added yet</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-soft dark:text-zinc-400">
                Tap the <strong className="font-semibold text-ink dark:text-white">+</strong> button on any
                destination card to build a shareable route, or load a sample itinerary.
              </p>
              <div className="mt-5">
                <MagneticWrap maxOffset={5}>
                  <button
                    type="button"
                    data-journey-sample-tour
                    onClick={() => addManyToJourney(['sajek-valley', 'coxs-bazar'])}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-xs font-semibold text-[#FAF5EC] transition-colors hover:bg-[#312922] active:scale-[0.98] dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
                  >
                    <Route className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>Load Sample Route (Sajek + Cox&apos;s Bazar)</span>
                  </button>
                </MagneticWrap>
              </div>
            </div>
          ) : (
            <>
              <SectionErrorBoundary
                compact
                title="Route visualizer unavailable"
                description="Your saved stops are safe below. Retry to redraw the route and elevation chart."
              >
                <RouteElevationVisualizer
                  spots={journeySpots}
                  totalKm={journeyMetrics.totalKm}
                  onSelectSpot={openSpot}
                  onVisualizeOnMap={stopCount >= 2 ? handleVisualizeOnMap : undefined}
                />
              </SectionErrorBoundary>
              <ol className="flex flex-col">
              {journeySpots.map((spot, idx) => {
                const legKm = journeyMetrics.legDistances[idx];
                return (
                  <Fragment key={spot.id}>
                    <li
                      data-journey-stop-item={spot.id}
                      className="flex items-center gap-3 rounded-xl border border-line bg-[#EAE0D0]/65 p-2.5 pr-3 transition-colors dark:border-white/[0.09] dark:bg-[#111113]"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink font-mono text-xs font-semibold text-[#FAF5EC] tabular-nums dark:bg-stone-100 dark:text-[#0A0A0B]">
                        {idx + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() => openSpot(spot.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <img
                          src={getImageSrc(spot.images.cover, 'thumb')}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={(e) => handleImageFallback(e, spot.images.cover)}
                          className="h-11 w-11 shrink-0 rounded-lg bg-line object-cover"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-display text-sm font-semibold text-ink dark:text-stone-100">
                            {spot.name}
                          </span>
                          <span className="block truncate text-[11px] text-ink-soft dark:text-zinc-400">
                            {spot.district} · {spot.division}
                          </span>
                        </span>
                      </button>

                      {/* Reorder & Remove Controls */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          data-journey-move-up={spot.id}
                          disabled={idx === 0}
                          onClick={() => moveJourneySpot(idx, -1)}
                          aria-label={`Move ${spot.name} up`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/10 dark:text-stone-200 dark:hover:bg-white/10"
                        >
                          <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          data-journey-move-down={spot.id}
                          disabled={idx === stopCount - 1}
                          onClick={() => moveJourneySpot(idx, 1)}
                          aria-label={`Move ${spot.name} down`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/10 dark:text-stone-200 dark:hover:bg-white/10"
                        >
                          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          data-journey-remove={spot.id}
                          onClick={() => removeJourneySpot(spot.id)}
                          aria-label={`Remove ${spot.name} from My Journey`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-mist transition-colors hover:bg-canvas hover:text-bd-red dark:hover:bg-white/10"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </li>

                    {typeof legKm === 'number' && (
                      <div className="my-1.5 flex items-center gap-2 pl-6">
                        <span className="h-5 w-px bg-line dark:bg-white/15" aria-hidden="true" />
                        <span
                          data-journey-leg-km={idx}
                          className="inline-flex items-center gap-1 rounded-md border border-line bg-[#FAF5EC] px-2 py-0.5 font-mono text-[11px] font-medium text-bd-green tabular-nums dark:border-white/10 dark:bg-[#111113] dark:text-emerald-400"
                        >
                          <Route className="h-3 w-3" strokeWidth={1.85} aria-hidden="true" />
                          {legKm} km
                        </span>
                      </div>
                    )}
                  </Fragment>
                );
              })}
              </ol>
            </>
          )}
        </div>

        {/* Sheet Actions Footer */}
        {stopCount > 0 && (
          <SheetFooter
            data-journey-stagger
            className="border-t border-line bg-[#EAE0D0]/55 p-5 dark:border-white/[0.09] dark:bg-[#111113] sm:px-6"
          >
            <button
              ref={copyBtnRef}
              type="button"
              data-journey-copy
              data-cursor="magnetic"
              onClick={handleCopyLink}
              className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors duration-200 active:scale-[0.98] ${
                copied
                  ? 'border-bd-green bg-bd-green text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-[#0A0A0B]'
                  : 'border-line bg-canvas text-ink hover:border-haze hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-stone-100 dark:hover:bg-white/10'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.2} />
                  Copied ✓
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" strokeWidth={1.9} />
                  Copy shareable link
                </>
              )}
            </button>

            <MagneticWrap maxOffset={5} className="inline-flex w-full" disabled={stopCount < 2}>
              <button
                type="button"
                data-journey-visualize
                data-cursor="magnetic"
                disabled={stopCount < 2}
                onClick={handleVisualizeOnMap}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-semibold text-[#FAF5EC] transition-colors hover:bg-[#312922] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
              >
                <MapIcon className="h-4 w-4" strokeWidth={1.9} />
                {stopCount < 2 ? 'Add 1 more stop for map route' : 'Visualize route on map'}
              </button>
            </MagneticWrap>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

/**
 * Floating bottom editorial Journey Dock (`My Journey · 3 Stops · 642 km →`, `z-[65]`)
 * + accessible shadcn Sheet Slide-Over Drawer (`backdrop: z-[100]`, `panel: z-[101]`).
 */
export function JourneyDrawer() {
  const { journeySpots, journeyMetrics, journeyDrawerOpen, setJourneyDrawerOpen } = useShowcase();

  const count = journeySpots.length;
  const dockVisible = count > 0 && !journeyDrawerOpen;

  return (
    <>
      {dockVisible && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[65] flex justify-center px-3 sm:bottom-5">
          <button
            type="button"
            data-journey-dock
            data-cursor="magnetic"
            onClick={() => setJourneyDrawerOpen(true)}
            className="glass pointer-events-auto inline-flex max-w-[calc(100vw-2rem)] animate-[rise-in_320ms_cubic-bezier(0.22,1,0.36,1)_both] items-center gap-2.5 rounded-xl border border-line py-2.5 pr-4 pl-3.5 text-xs font-medium text-ink shadow-[0_14px_34px_-14px_rgba(46,36,26,0.22)] transition-colors duration-200 hover:border-haze active:scale-95 dark:border-white/[0.12] dark:bg-[#111113]/92 dark:text-stone-100 dark:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)] sm:gap-3 sm:py-2.5 sm:pr-4.5 sm:pl-4 sm:text-sm"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-bd-green dark:bg-emerald-400" aria-hidden="true" />

            <span className="truncate whitespace-nowrap tabular-nums">
              <span className="font-semibold">My Journey</span>
              <span className="mx-1.5 text-mist">·</span>
              <span>
                {count} {count === 1 ? 'Stop' : 'Stops'}
              </span>
              {count >= 2 && (
                <>
                  <span className="mx-1.5 text-mist">·</span>
                  <span className="font-mono text-bd-green dark:text-emerald-400">{journeyMetrics.totalKm} km</span>
                </>
              )}
            </span>

            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-mist" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      <JourneySheet open={journeyDrawerOpen} onOpenChange={setJourneyDrawerOpen} />
    </>
  );
}
