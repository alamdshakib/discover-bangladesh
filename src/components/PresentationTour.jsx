import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Pause, Play, X } from 'lucide-react';
import { SAMPLE_GRAND_TOUR_IDS, SECTION_IDS } from '@data';
import { useShowcase, useTheme } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis, scrollToTarget } from '@animations';
import { playTactileClick } from '@utils';

const AUTO_HOLD_MS = 5500;

const TOUR_STEPS = [
  {
    id: 'intro',
    number: '01',
    title: 'Brand & Cartographic Intro',
    cue: 'Custom GeoJSON Bangladesh silhouette & brand emblem morphing into the opening stage.',
    settleMs: 3400,
  },
  {
    id: 'hero-filmstrip',
    number: '02',
    title: 'Interactive Hero & Live Filmstrip',
    cue: "Live scene switcher across Bangladesh's four primary landscapes.",
    settleMs: 1600,
  },
  {
    id: 'four-realms',
    number: '03',
    title: 'Four Realms Editorial Accordion',
    cue: 'Interactive 4-column editorial gateway with live regional telemetry.',
    settleMs: 3200,
  },
  {
    id: 'six-seasons',
    number: '04',
    title: 'Six Seasons of Bengal · ষড়ঋতু',
    cue: "Celebrating Bengal's six distinct seasons with subtle atmospheric weather.",
    settleMs: 3200,
  },
  {
    id: 'showcase-views',
    number: '05',
    title: '48 Destinations & Multi-View Engine',
    cue: '48 curated destinations across all 8 divisions in multiple editorial layouts.',
    settleMs: 3300,
  },
  {
    id: 'spot-dossier',
    number: '06',
    title: 'Destination Dossier, Weather & Deck',
    cue: 'Real-time Open-Meteo weather, golden-hour solar arc, and tactile photo deck.',
    settleMs: 3100,
  },
  {
    id: 'relief-map-3d',
    number: '07',
    title: 'Real 3D Topographic Relief Map',
    cue: 'True GeoJSON 3D topographic relief of Bangladesh with live Haversine flight arcs.',
    settleMs: 2500,
  },
  {
    id: 'route-elevation',
    number: '08',
    title: 'D3 Cartographic Route & Elevation',
    cue: 'Multi-stop route planner with D3 map path and elevation profile.',
    settleMs: 1500,
  },
  {
    id: 'poster-studio',
    number: '09',
    title: 'Editorial Poster Studio',
    cue: 'Instant high-resolution archival travel poster generator.',
    settleMs: 1600,
  },
  {
    id: 'theme-finale',
    number: '10',
    title: 'Circular Theme Ripple & Finale',
    cue: 'Native View Transitions API theme morph and live Dhaka telemetry.',
    settleMs: 3200,
  },
];

function scrollSectionClean(target, offset = -84) {
  const lenis = getLenis();
  if (lenis && lenis.isStopped) {
    lenis.start();
  }
  if (target === 0) {
    scrollToTarget(0, { offset: 0 });
    return;
  }
  scrollToTarget(target, { offset });
}

function PresentationDock({ closePresentation }) {
  const {
    setViewMode,
    openSpot,
    closeSpot,
    closeLightbox,
    addManyToJourney,
    setJourneyDrawerOpen,
    openPosterStudio,
    closePosterStudio,
    closeTripFinder,
    closeCommandPalette,
    closeExhibition,
  } = useShowcase();
  const { toggleTheme } = useTheme();

  const [stepIndex, setStepIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const timersRef = useRef([]);
  const autoFillRef = useRef(null);
  const themeFlippedRef = useRef(false);

  const actionsRef = useRef({});
  useEffect(() => {
    actionsRef.current = {
      setViewMode,
      openSpot,
      closeSpot,
      closeLightbox,
      addManyToJourney,
      setJourneyDrawerOpen,
      openPosterStudio,
      closePosterStudio,
      closeTripFinder,
      closeCommandPalette,
      closeExhibition,
      toggleTheme,
    };
  });

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn, delayMs) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
    return id;
  }, []);

  const cleanupOverlays = useCallback(() => {
    const a = actionsRef.current;
    a.closeLightbox?.();
    a.closeSpot?.();
    a.setJourneyDrawerOpen?.(false);
    a.closePosterStudio?.();
    a.closeTripFinder?.();
    a.closeCommandPalette?.();
    a.closeExhibition?.();

    if (themeFlippedRef.current) {
      themeFlippedRef.current = false;
      a.toggleTheme?.({ fromToggle: true });
    }

    const lenis = getLenis();
    if (lenis && lenis.isStopped) {
      lenis.start();
    }
    window.requestAnimationFrame(() => ScrollTrigger.refresh());
  }, []);

  const exitPresentation = useCallback(() => {
    clearScheduledTimers();
    cleanupOverlays();
    closePresentation();
  }, [clearScheduledTimers, cleanupOverlays, closePresentation]);

  const goNext = useCallback(() => {
    setStepIndex((curr) => (curr < TOUR_STEPS.length - 1 ? curr + 1 : curr));
  }, []);

  const goPrev = useCallback(() => {
    setStepIndex((curr) => (curr > 0 ? curr - 1 : curr));
  }, []);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  // Capture-phase keyboard controls so Slide modals never hijack ArrowLeft/Right or Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      if (
        target instanceof Element &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape' || (e.key.toLowerCase() === 'p' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        playTactileClick();
        exitPresentation();
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        playTactileClick();
        goNext();
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        playTactileClick();
        goPrev();
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        playTactileClick();
        toggleAutoPlay();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [exitPresentation, goNext, goPrev, toggleAutoPlay]);

  // Execute the active step's deterministic real-state showcase sequence
  useEffect(() => {
    clearScheduledTimers();
    cleanupOverlays();

    const step = TOUR_STEPS[stepIndex];
    if (!step) return undefined;

    // Slight defer lets closed modals/drawers release useScrollLock cleanly before scrolling
    scheduleTimer(() => {
      const a = actionsRef.current;

      switch (step.id) {
        case 'intro': {
          scrollSectionClean(0);
          window.dispatchEvent(new CustomEvent('db:intro-replay'));
          break;
        }
        case 'hero-filmstrip': {
          scrollSectionClean(0);
          window.dispatchEvent(new CustomEvent('db:tour-hero-scene', { detail: { index: 0 } }));
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-hero-scene', { detail: { index: 1 } }));
          }, 700);
          break;
        }
        case 'four-realms': {
          scrollSectionClean('#realms', -84);
          window.dispatchEvent(new CustomEvent('db:tour-realm', { detail: { index: 0 } }));
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-realm', { detail: { index: 1 } }));
          }, 1150);
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-realm', { detail: { index: 2 } }));
          }, 2300);
          break;
        }
        case 'six-seasons': {
          scrollSectionClean('#seasons', -84);
          window.dispatchEvent(new CustomEvent('db:tour-season', { detail: { index: 0 } }));
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-season', { detail: { index: 1 } }));
          }, 1100);
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-season', { detail: { index: 4 } }));
          }, 2300);
          break;
        }
        case 'showcase-views': {
          a.setViewMode?.('editorial');
          scrollSectionClean(`#${SECTION_IDS.showcase}`, -88);
          scheduleTimer(() => {
            a.setViewMode?.('expo');
            window.requestAnimationFrame(() => ScrollTrigger.refresh());
          }, 1050);
          scheduleTimer(() => {
            a.setViewMode?.('editorial');
            window.requestAnimationFrame(() => ScrollTrigger.refresh());
          }, 2550);
          break;
        }
        case 'spot-dossier': {
          a.openSpot?.('sajek-valley');
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-detail-slide', { detail: { index: 1 } }));
          }, 1150);
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-detail-slide', { detail: { index: 2 } }));
          }, 2300);
          break;
        }
        case 'relief-map-3d': {
          scrollSectionClean(`#${SECTION_IDS.atlas}`, -88);
          window.dispatchEvent(new CustomEvent('db:tour-atlas-spot', { detail: { spotId: 'sajek-valley' } }));
          window.dispatchEvent(new CustomEvent('db:tour-atlas-hub', { detail: { hubId: 'dhaka' } }));
          scheduleTimer(() => {
            window.dispatchEvent(new CustomEvent('db:tour-atlas-hub', { detail: { hubId: 'chattogram' } }));
          }, 1350);
          break;
        }
        case 'route-elevation': {
          a.addManyToJourney?.(SAMPLE_GRAND_TOUR_IDS);
          a.setJourneyDrawerOpen?.(true);
          break;
        }
        case 'poster-studio': {
          a.openPosterStudio?.('sajek-valley');
          break;
        }
        case 'theme-finale': {
          const footerTarget = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          scrollSectionClean(footerTarget, 0);
          scheduleTimer(() => {
            themeFlippedRef.current = true;
            a.toggleTheme?.({ fromToggle: true });
          }, 950);
          scheduleTimer(() => {
            if (themeFlippedRef.current) {
              themeFlippedRef.current = false;
              a.toggleTheme?.({ fromToggle: true });
            }
          }, 2400);
          break;
        }
        default:
          break;
      }
    }, 36);

    return () => {
      clearScheduledTimers();
    };
  }, [stepIndex, clearScheduledTimers, cleanupOverlays, scheduleTimer]);

  // Auto-Play progression + bottom hairline progress bar
  useLayoutEffect(() => {
    const bar = autoFillRef.current;
    const step = TOUR_STEPS[stepIndex];
    if (!step || !autoPlay) {
      if (bar) {
        gsap.killTweensOf(bar);
        gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
      }
      return undefined;
    }

    if (stepIndex >= TOUR_STEPS.length - 1) {
      if (bar) {
        gsap.killTweensOf(bar);
        gsap.set(bar, { scaleX: 1, transformOrigin: 'left center' });
      }
      const pauseId = window.setTimeout(() => setAutoPlay(false), 4500);
      return () => window.clearTimeout(pauseId);
    }

    const totalDelayMs = step.settleMs + AUTO_HOLD_MS;
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;

    if (bar && !reduce) {
      gsap.fromTo(
        bar,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: totalDelayMs / 1000,
          ease: 'none',
          transformOrigin: 'left center',
          force3D: true,
        }
      );
    }

    const advanceId = window.setTimeout(() => {
      setStepIndex((curr) => (curr < TOUR_STEPS.length - 1 ? curr + 1 : curr));
    }, totalDelayMs);

    return () => {
      window.clearTimeout(advanceId);
      if (bar) gsap.killTweensOf(bar);
    };
  }, [autoPlay, stepIndex]);

  // Guarantee clean overlay & scroll restore if PresentationTour unmounts externally
  useEffect(() => {
    return () => {
      clearScheduledTimers();
      cleanupOverlays();
    };
  }, [clearScheduledTimers, cleanupOverlays]);

  const activeStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const stepPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  return createPortal(
    <aside
      data-presentation-dock
      data-tour-step={stepIndex + 1}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label="Guided Stage Presentation Controls"
      className="modal-starting-enter pointer-events-auto fixed inset-x-0 bottom-5 z-[115] mx-auto flex w-[calc(100%-24px)] max-w-3xl flex-col overflow-hidden rounded-2xl border border-hairline-editorial bg-[#FAF9F6]/94 text-ink shadow-[0_24px_64px_-20px_rgba(17,17,17,0.38)] backdrop-blur-md dark:bg-[#0A0A0B]/94 dark:text-stone-100 dark:shadow-[0_28px_72px_-20px_rgba(0,0,0,0.88)]"
    >
      {/* Razor-thin Top-Edge Hairline Step Progress Indicator */}
      <div aria-hidden="true" className="relative h-[2px] w-full bg-ink/10 dark:bg-white/10">
        <div
          className="h-full bg-ink transition-[width] duration-300 ease-out dark:bg-[#FAF9F6]"
          style={{ width: `${stepPct}%` }}
        />
        <div
          ref={autoFillRef}
          className="absolute inset-0 origin-left bg-bd-green will-change-transform dark:bg-emerald-400"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        {/* Step Title & Single-Line Speaker Cue */}
        <div className="min-w-0 flex-1">
          <p
            data-tour-title
            className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink uppercase leading-[1.25] tabular-nums dark:text-stone-100"
          >
            <span>
              {activeStep.number} / {String(TOUR_STEPS.length).padStart(2, '0')}
            </span>
            <span className="text-ink/25 dark:text-white/25" aria-hidden="true">
              ·
            </span>
            <span className="font-sans text-xs font-semibold tracking-normal normal-case">
              {activeStep.title}
            </span>
          </p>
          <p
            data-tour-cue
            className="mt-0.5 truncate text-xs leading-[1.35] text-ink-soft pb-[0.06em] dark:text-zinc-400"
          >
            {activeStep.cue}
          </p>
        </div>

        {/* Minimal Architectural Transport Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-tour-prev
            disabled={stepIndex === 0}
            onClick={() => {
              playTactileClick();
              goPrev();
            }}
            aria-label="Previous presentation step (ArrowLeft)"
            title="Previous Step (←)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-hairline-editorial bg-white text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-35 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
          </button>

          <button
            type="button"
            data-tour-autoplay
            aria-pressed={autoPlay}
            onClick={() => {
              playTactileClick();
              toggleAutoPlay();
            }}
            aria-label={autoPlay ? 'Pause presentation auto-play (Space)' : 'Start presentation auto-play (Space)'}
            title="Auto-Play (Space)"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              autoPlay
                ? 'border-ink bg-ink text-[#FAF9F6] dark:border-stone-100 dark:bg-stone-100 dark:text-[#0A0A0B]'
                : 'border-hairline-editorial bg-white text-ink hover:bg-canvas dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]'
            }`}
          >
            {autoPlay ? (
              <Pause className="h-3 w-3" strokeWidth={2.1} />
            ) : (
              <Play className="h-3 w-3" strokeWidth={2.1} />
            )}
            <span>{autoPlay ? 'Pause' : 'Auto'}</span>
          </button>

          <button
            type="button"
            data-tour-next
            disabled={stepIndex >= TOUR_STEPS.length - 1}
            onClick={() => {
              playTactileClick();
              goNext();
            }}
            aria-label="Next presentation step (ArrowRight)"
            title="Next Step (→)"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-ink px-3 text-xs font-semibold text-[#FAF9F6] transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-35 dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
          >
            <span>Next</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </button>

          <button
            type="button"
            data-tour-exit
            onClick={() => {
              playTactileClick();
              exitPresentation();
            }}
            aria-label="Exit guided presentation mode (Esc)"
            title="Exit Presentation (Esc)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-hairline-editorial bg-white text-ink-soft transition-colors hover:text-ink dark:bg-white/[0.06] dark:text-zinc-400 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </aside>,
    document.body
  );
}

/**
 * Stage-Ready 10-Step Guided Presentation Mode (`P` shortcut or Navbar `Present` trigger).
 */
export function PresentationTour() {
  const { presentationOpen, closePresentation } = useShowcase();
  if (!presentationOpen) return null;
  return <PresentationDock closePresentation={closePresentation} />;
}
