import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, X } from 'lucide-react';
import { SPOT_CATEGORIES, getSpotBengaliName } from '@data';
import { useLiveWeather, useScrollLock, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { formatCoordinates, getImageSrc, playTactileClick } from '@utils';
import { WeatherConditionIcon } from './ui/WeatherBadge.jsx';
import { MagneticWrap } from './MagneticWrap.jsx';

const FILTER_OPTIONS = ['All', ...SPOT_CATEGORIES];
const AUTO_ADVANCE_SEC = 6;

function extractStoryExcerpt(spot) {
  if (!spot) return '';
  const firstSentence = (spot.description || '').split('. ')[0];
  if (!firstSentence) return spot.tagline || '';
  return `${spot.tagline} ${firstSentence.endsWith('.') ? firstSentence : `${firstSentence}.`}`;
}

function ExhibitionStage({ initialSpotId }) {
  const { spots, openSpot, closeExhibition } = useShowcase();

  const initialCategory = useMemo(() => {
    if (!initialSpotId) return 'All';
    const match = spots.find((s) => s.id === initialSpotId);
    return match ? 'All' : 'All';
  }, [initialSpotId, spots]);

  const [category, setCategory] = useState(initialCategory);
  const filteredSpots = useMemo(() => {
    if (category === 'All') return spots;
    return spots.filter((s) => s.category === category);
  }, [category, spots]);

  const [slideIndex, setSlideIndex] = useState(() => {
    if (!initialSpotId) return 0;
    const idx = spots.findIndex((s) => s.id === initialSpotId);
    return idx >= 0 ? idx : 0;
  });
  const [prevSlide, setPrevSlide] = useState(null);
  const [transitionDir, setTransitionDir] = useState(1);
  const [transitionNonce, setTransitionNonce] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const stageRef = useRef(null);
  const activeImgRef = useRef(null);
  const incomingLayerRef = useRef(null);
  const progressBarRef = useRef(null);
  const closeBtnRef = useRef(null);
  const slideIdxRef = useRef(slideIndex);

  useScrollLock(true);

  const safeIndex = Math.min(Math.max(0, slideIndex), Math.max(0, filteredSpots.length - 1));
  const currentSpot = filteredSpots[safeIndex] ?? spots[0];
  const { weather, loading: weatherLoading } = useLiveWeather(currentSpot);

  useEffect(() => {
    slideIdxRef.current = safeIndex;
  }, [safeIndex]);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeBtnRef.current?.focus({ preventScroll: true });
    return () => {
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  // Preload neighbor high-res frames so manual or auto steps never blink
  useEffect(() => {
    if (filteredSpots.length <= 1) return;
    const nextSpot = filteredSpots[(safeIndex + 1) % filteredSpots.length];
    const prevNeighbor = filteredSpots[(safeIndex - 1 + filteredSpots.length) % filteredSpots.length];
    [nextSpot, prevNeighbor].forEach((neighbor) => {
      const url = getImageSrc(neighbor?.images?.cover ?? '', 'full');
      if (url) {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
      }
    });
  }, [filteredSpots, safeIndex]);

  const stepTo = useCallback(
    (delta) => {
      if (filteredSpots.length <= 1) return;
      const curr = slideIdxRef.current;
      const next = (curr + delta + filteredSpots.length) % filteredSpots.length;
      if (next === curr) return;
      setPrevSlide(filteredSpots[curr]);
      setTransitionDir(delta >= 0 ? 1 : -1);
      setSlideIndex(next);
      setTransitionNonce((n) => n + 1);
    },
    [filteredSpots]
  );

  const handleSelectCategory = (nextCat) => {
    if (nextCat === category) return;
    playTactileClick();
    setPrevSlide(currentSpot);
    setTransitionDir(1);
    setCategory(nextCat);
    setSlideIndex(0);
    setTransitionNonce((n) => n + 1);
  };

  const handleOpenDossier = () => {
    if (!currentSpot) return;
    playTactileClick();
    const spotId = currentSpot.id;
    closeExhibition();
    openSpot(spotId);
  };

  // Keyboard navigation (`ArrowRight`, `ArrowLeft`, `Space` auto-play toggle, `Escape` exit)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        playTactileClick();
        closeExhibition();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        playTactileClick();
        stepTo(1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        playTactileClick();
        stepTo(-1);
        return;
      }
      if (e.code === 'Space' || e.key === ' ') {
        const tag = e.target instanceof Element ? e.target.tagName : '';
        if (tag === 'BUTTON' || tag === 'A') {
          // Keep Spacebar consistent as Exhibition auto-play toggle anywhere inside gallery stage
          e.preventDefault();
        } else {
          e.preventDefault();
        }
        playTactileClick();
        setAutoPlay((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeExhibition, stepTo]);

  // Continuous Ken Burns camera drift (`scale: 1.02 -> 1.10`) + numeric-proxy clip-path reveal
  useLayoutEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const incomingLayer = incomingLayerRef.current;
    const imgEl = activeImgRef.current;
    if (!imgEl) return undefined;

    const ctx = gsap.context(() => {
      if (reduce) {
        gsap.set(imgEl, { scale: 1.02, force3D: true });
        if (incomingLayer) {
          incomingLayer.style.clipPath = 'inset(0% 0% 0% 0%)';
          incomingLayer.style.opacity = '1';
        }
        return;
      }

      gsap.fromTo(
        imgEl,
        { scale: 1.02 },
        { scale: 1.1, duration: 12, ease: 'none', force3D: true }
      );

      if (incomingLayer && transitionNonce > 0) {
        const proxy = { pct: 100 };
        const applyClip = () => {
          const val = proxy.pct.toFixed(2);
          incomingLayer.style.clipPath =
            transitionDir >= 0 ? `inset(0% 0% 0% ${val}%)` : `inset(0% ${val}% 0% 0%)`;
        };
        applyClip();
        gsap.fromTo(
          incomingLayer,
          { opacity: 0.72 },
          { opacity: 1, duration: 0.72, ease: 'power3.inOut' }
        );
        gsap.to(proxy, {
          pct: 0,
          duration: 0.72,
          ease: 'power3.inOut',
          onUpdate: applyClip,
          onComplete: () => {
            incomingLayer.style.clipPath = 'inset(0% 0% 0% 0%)';
            setPrevSlide(null);
          },
        });
      } else if (incomingLayer) {
        incomingLayer.style.clipPath = 'inset(0% 0% 0% 0%)';
        incomingLayer.style.opacity = '1';
      }
    }, stageRef);

    return () => ctx.revert();
  }, [currentSpot.id, transitionNonce, transitionDir]);

  // Calm 6-second auto-advance timeline & razor-thin hairline progress bar
  useEffect(() => {
    const bar = progressBarRef.current;
    if (!autoPlay) {
      if (bar) {
        gsap.killTweensOf(bar);
        gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
      }
      return undefined;
    }

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (bar && !reduce) {
      gsap.fromTo(
        bar,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: AUTO_ADVANCE_SEC,
          ease: 'none',
          transformOrigin: 'left center',
          force3D: true,
        }
      );
    }

    const timerId = window.setTimeout(() => {
      stepTo(1);
    }, AUTO_ADVANCE_SEC * 1000);

    return () => {
      window.clearTimeout(timerId);
      if (bar) gsap.killTweensOf(bar);
    };
  }, [autoPlay, safeIndex, category, stepTo]);

  if (!currentSpot) return null;

  const activePhotoUrl = getImageSrc(currentSpot.images.cover, 'full');
  const prevPhotoUrl = prevSlide ? getImageSrc(prevSlide.images.cover, 'full') : null;
  const counterLabel = `${String(safeIndex + 1).padStart(2, '0')} / ${String(filteredSpots.length).padStart(2, '0')}`;
  const bengaliName = getSpotBengaliName(currentSpot);

  return (
    <div
      ref={stageRef}
      data-exhibition-mode
      role="dialog"
      aria-modal="true"
      aria-label="Exhibition Mode — Fullscreen Gallery Presentation"
      className="fixed inset-0 z-[92] overflow-hidden bg-[#07080A] text-[#F5F5F4] select-none"
    >
      {/* Underlying outgoing frame for zero-cut wipe transitions */}
      {prevPhotoUrl && prevSlide?.id !== currentSpot.id && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={prevPhotoUrl}
            alt=""
            draggable={false}
            className="h-full w-full scale-[1.06] object-cover object-center"
          />
        </div>
      )}

      {/* Active Ken Burns full-bleed photographic canvas */}
      <div
        ref={incomingLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden will-change-[clip-path,opacity]"
      >
        <img
          ref={activeImgRef}
          key={`${currentSpot.id}-${category}`}
          src={activePhotoUrl}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="sync"
          draggable={false}
          className="h-full w-full object-cover object-center will-change-transform"
        />
      </div>

      {/* Museum gradient scrims for crisp projector legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2]"
        style={{
          background:
            'linear-gradient(to bottom, rgba(7, 8, 10, 0.72) 0%, rgba(7, 8, 10, 0.14) 30%, rgba(7, 8, 10, 0.24) 55%, rgba(7, 8, 10, 0.92) 100%)',
        }}
      />

      {/* Top Architectural Bar: Curatorial Title, Chapter Pills & Exit */}
      <header className="fixed inset-x-0 top-0 z-[5] flex flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-6">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] font-medium tracking-[0.26em] text-white/60 uppercase sm:text-[11px]">
            EXHIBITION GALLERY · 48 PLACES
          </span>
        </div>

        <nav
          aria-label="Exhibition chapter filter"
          className="flex items-center gap-1 rounded-full border border-white/15 bg-black/45 p-1 backdrop-blur-md"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = category === option;
            return (
              <button
                key={option}
                type="button"
                data-exhibition-filter={option.toLowerCase()}
                onClick={() => handleSelectCategory(option)}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-[0.08em] uppercase transition-colors ${
                  active
                    ? 'bg-[#FAF9F6] text-[#07080A]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {option}
              </button>
            );
          })}
        </nav>

        <button
          ref={closeBtnRef}
          type="button"
          data-exhibition-close
          data-cursor="magnetic"
          onClick={() => {
            playTactileClick();
            closeExhibition();
          }}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 font-mono text-[11px] font-medium tracking-[0.14em] text-[#F5F5F4] uppercase backdrop-blur-md transition-colors hover:border-white/35 hover:bg-black/70"
        >
          <span>Exit</span>
          <span className="text-white/45" aria-hidden="true">
            Esc
          </span>
          <X className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </header>

      {/* Bottom Stage: Architectural Editorial Caption (Left) + Gallery Controls (Right) */}
      <div className="fixed inset-x-0 bottom-0 z-[5] flex flex-col justify-between gap-6 px-6 pb-7 sm:px-10 sm:pb-9 lg:flex-row lg:items-end">
        {/* Bottom-Left Editorial Readout */}
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-medium tracking-[0.2em] text-white/75 uppercase tabular-nums">
            <span data-exhibition-counter className="text-[#FAF9F6]">
              {counterLabel}
            </span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span>
              {currentSpot.division} · {currentSpot.category}
            </span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span className="text-stone-300">{formatCoordinates(currentSpot.coordinates)}</span>
            {!weatherLoading && weather && (
              <>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-stone-200">
                  <WeatherConditionIcon icon={weather.icon} className="h-3.5 w-3.5" />
                  <span>{weather.temperature}°C</span>
                  <span className="text-white/55">{weather.label}</span>
                </span>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1.5">
            <h2
              data-exhibition-title
              className="font-display text-3xl leading-[1.15] font-bold tracking-[-0.03em] text-[#FAF9F6] pb-[0.12em] -mb-[0.12em] sm:text-5xl lg:text-[3.5rem]"
            >
              {currentSpot.name}
            </h2>
            <span
              data-exhibition-bengali
              className="text-xl leading-[1.35] font-medium tracking-[0.03em] text-stone-300/95 pb-1 sm:text-2xl lg:text-[1.75rem]"
              style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
            >
              {bengaliName}
            </span>
          </div>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-300/90 sm:text-base">
            {extractStoryExcerpt(currentSpot)}
          </p>
        </div>

        {/* Bottom-Right Controls & Dossier Transition */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end">
          <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/50 p-1 backdrop-blur-md">
            <button
              type="button"
              data-exhibition-prev
              onClick={() => {
                playTactileClick();
                stepTo(-1);
              }}
              aria-label="Previous slide (ArrowLeft)"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/12 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              data-exhibition-autoplay
              onClick={() => {
                playTactileClick();
                setAutoPlay((prev) => !prev);
              }}
              aria-label={autoPlay ? 'Pause auto-advance (Space)' : 'Start 6s auto-advance (Space)'}
              aria-pressed={autoPlay}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 font-mono text-[11px] font-medium tracking-[0.12em] uppercase transition-colors ${
                autoPlay
                  ? 'bg-[#FAF9F6] text-[#07080A]'
                  : 'text-white/80 hover:bg-white/12 hover:text-white'
              }`}
            >
              {autoPlay ? (
                <Pause className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Play className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              <span>{autoPlay ? 'Auto On' : 'Auto'}</span>
            </button>
            <button
              type="button"
              data-exhibition-next
              onClick={() => {
                playTactileClick();
                stepTo(1);
              }}
              aria-label="Next slide (ArrowRight)"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/12 hover:text-white"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </div>

          <MagneticWrap>
            <button
              type="button"
              data-exhibition-dossier
              onClick={handleOpenDossier}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FAF9F6] px-5 text-xs font-semibold tracking-[0.02em] text-[#07080A] transition-colors hover:bg-stone-200 active:scale-[0.98]"
            >
              <span>Open Full Dossier</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </MagneticWrap>
        </div>
      </div>

      {/* Razor-thin Bottom Auto-Advance Hairline Progress Bar */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-[6] h-[2px] bg-white/12">
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[#FAF9F6] will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  );
}

/**
 * Fullscreen Museum Gallery Presentation Mode (`z-[92]`, `E` shortcut).
 */
export function ExhibitionMode() {
  const { exhibitionOpen, exhibitionSpotId } = useShowcase();
  if (!exhibitionOpen) return null;
  return createPortal(<ExhibitionStage initialSpotId={exhibitionSpotId} />, document.body);
}
