import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, MoveHorizontal } from 'lucide-react';
import { useShowcase } from '@hooks';
import { getImageSrc, handleImageFallback } from '@utils';

const CURTAIN_PAIRS = [
  {
    id: 'sajek-mist-dusk',
    spotId: 'sajek-valley',
    pillLabel: 'Sajek Valley',
    leftLabel: 'MIST',
    rightLabel: 'GOLDEN DUSK',
    leftIndex: 1, // gallery[0] = cloud mist
    rightIndex: 2, // gallery[1] = sunrise/golden dusk
    leftFilter: 'saturate(0.76) contrast(1.02) brightness(0.98) hue-rotate(8deg)',
    rightFilter: 'saturate(1.12) contrast(1.05) sepia(0.14)',
    caption: 'Highland cloud ridges shifting from morning mist into warm Kasalong dusk.',
  },
  {
    id: 'ratargul-dry-monsoon',
    spotId: 'ratargul-swamp-forest',
    pillLabel: 'Ratargul Swamp',
    leftLabel: 'DRY CANOPY',
    rightLabel: 'MONSOON FLOOD',
    leftIndex: 1, // gallery[0]
    rightIndex: 3, // gallery[2] = monsoon flood
    leftFilter: 'saturate(0.72) contrast(1.02) brightness(0.96)',
    rightFilter: 'saturate(1.14) contrast(1.06)',
    caption: 'Submerged koroch corridors expanding into an inland mirror when Meghalaya rains arrive.',
  },
  {
    id: 'coxs-bazar-dawn-sunset',
    spotId: 'coxs-bazar',
    pillLabel: "Cox's Bazar",
    leftLabel: 'DAWN TIDE',
    rightLabel: 'SUNSET HORIZON',
    leftIndex: 2, // gallery[1] = daytime/dawn beach
    rightIndex: 0, // cover = fiery sunset
    leftFilter: 'saturate(0.84) contrast(1.03) brightness(0.99) hue-rotate(-6deg)',
    rightFilter: 'saturate(1.14) contrast(1.06) sepia(0.1)',
    caption: 'The world’s longest natural coastline passing from crisp coastal morning to amber tide.',
  },
];

function getSpotFrame(spot, frameIdx) {
  if (!spot) return '';
  if (frameIdx === 0) return spot.images?.cover ?? '';
  return spot.images?.gallery?.[frameIdx - 1] ?? spot.images?.cover ?? '';
}

/**
 * [Upgrade #4] 60fps Draggable "Mist ↔ Golden Hour" Photo Comparison Curtain.
 * - Pure pointer events writing directly to CSS custom property `--split` on the stage ref
 *   (zero React `setState` on `pointermove`).
 * - Supports mouse/touch drag + keyboard slider controls (`←` / `→` / `Shift+Arrow` / `Home` / `End`).
 */
export const AtmosphereCurtain = memo(function AtmosphereCurtain() {
  const { spots, openSpot } = useShowcase();
  const [activeId, setActiveId] = useState(CURTAIN_PAIRS[0].id);

  const stageRef = useRef(null);
  const handleRef = useRef(null);
  const splitRef = useRef(50);
  const rectRef = useRef(null);
  const draggingRef = useRef(false);

  const pairs = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return CURTAIN_PAIRS.map((spec) => {
      const spot = byId[spec.spotId] ?? spots[0];
      return {
        ...spec,
        spot,
        leftRaw: getSpotFrame(spot, spec.leftIndex),
        rightRaw: getSpotFrame(spot, spec.rightIndex),
      };
    }).filter((p) => Boolean(p.spot));
  }, [spots]);

  const activePair = pairs.find((p) => p.id === activeId) ?? pairs[0];

  const applySplit = useCallback((pct) => {
    const clamped = Math.max(5, Math.min(95, pct));
    splitRef.current = clamped;
    if (stageRef.current) {
      stageRef.current.style.setProperty('--split', `${clamped.toFixed(2)}%`);
    }
    if (handleRef.current) {
      handleRef.current.setAttribute('aria-valuenow', String(Math.round(clamped)));
    }
  }, []);

  // Reset split gracefully to 50% when switching pairs
  useEffect(() => {
    applySplit(50);
  }, [activeId, applySplit]);

  const updateFromClientX = useCallback(
    (clientX) => {
      const rect = rectRef.current ?? stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      applySplit(pct);
    },
    [applySplit]
  );

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    rectRef.current = stageRef.current?.getBoundingClientRect() ?? null;
    updateFromClientX(e.clientX);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }
  };

  const onPointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const onPointerUp = (e) => {
    draggingRef.current = false;
    rectRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const onHandleKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 3;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      applySplit(splitRef.current - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      applySplit(splitRef.current + step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      applySplit(5);
    } else if (e.key === 'End') {
      e.preventDefault();
      applySplit(95);
    }
  };

  if (!activePair) return null;

  return (
    <section
      id="atmosphere-curtain"
      data-atmosphere-curtain
      aria-labelledby="atmosphere-curtain-heading"
      className="relative w-full bg-canvas py-20 text-ink transition-colors duration-300 dark:bg-[#090A0C] dark:text-[#F2EFE9] lg:py-24"
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
        {/* Header & Minimal 3-Pair Switcher */}
        <div className="mb-8 flex flex-col gap-5 border-b border-hairline-editorial pb-6 lg:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/75 uppercase dark:text-[#9C978E] md:text-[11px]">
              LIGHT &amp; SEASON STUDY · INTERACTIVE CURTAIN
            </p>
            <h2
              id="atmosphere-curtain-heading"
              className="mt-2 pb-[0.12em] -mb-[0.12em] font-display leading-[1.12] font-bold tracking-[-0.025em] text-ink dark:text-[#F2EFE9]"
              style={{ fontSize: 'clamp(2rem, 3.8vw, 3.6rem)' }}
            >
              Mist{' '}
              <span className="font-serif text-[1.1em] font-normal italic text-ink-soft dark:text-[#9C978E]">
                &harr; Golden Hour
              </span>
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Choose atmosphere comparison pair"
            className="flex flex-wrap gap-1.5"
          >
            {pairs.map((pair) => {
              const selected = pair.id === activePair.id;
              return (
                <button
                  key={pair.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-curtain-pair={pair.id}
                  data-cursor="magnetic"
                  onClick={() => setActiveId(pair.id)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors duration-200 active:scale-95 ${
                    selected
                      ? 'border-ink bg-ink text-[#F7F4EE] dark:border-[#F2EFE9] dark:bg-[#F2EFE9] dark:text-[#090A0C]'
                      : 'border-hairline-editorial bg-card text-ink-soft hover:text-ink dark:bg-[#111317] dark:text-[#9C978E] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  {pair.pillLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* 60fps Draggable Comparison Stage */}
        <div
          ref={stageRef}
          data-atmosphere-curtain-stage
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ '--split': '50%' }}
          className="dark-top-rim relative aspect-[16/10] max-h-[70vh] w-full cursor-ew-resize overflow-hidden rounded-2xl border border-hairline-editorial bg-[#090A0C] select-none touch-none sm:aspect-[16/9]"
        >
          {/* Base Layer (Right: Golden Hour / Monsoon / Sunset) */}
          <img
            key={`right-${activePair.id}`}
            src={getImageSrc(activePair.rightRaw, 'full')}
            alt={`${activePair.pillLabel} — ${activePair.rightLabel}`}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={(e) => handleImageFallback(e, activePair.rightRaw)}
            style={{ filter: activePair.rightFilter }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Clipped Left Layer (Mist / Dry Canopy / Dawn Tide) driven strictly by `--split` */}
          <div
            data-curtain-left-layer
            style={{ clipPath: 'inset(0 calc(100% - var(--split, 50%)) 0 0)' }}
            className="pointer-events-none absolute inset-0 overflow-hidden will-change-[clip-path]"
          >
            <img
              key={`left-${activePair.id}`}
              src={getImageSrc(activePair.leftRaw, 'full')}
              alt={`${activePair.pillLabel} — ${activePair.leftLabel}`}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={(e) => handleImageFallback(e, activePair.leftRaw)}
              style={{ filter: activePair.leftFilter }}
              className="h-full w-full object-cover object-center"
            />
          </div>

          {/* Subtle Top-Corner Architectural Labels */}
          <span className="pointer-events-none absolute top-4 left-4 z-10 rounded-lg border border-white/20 bg-[#090A0C]/72 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.2em] text-[#F2EFE9] uppercase">
            {activePair.leftLabel}
          </span>
          <span className="pointer-events-none absolute top-4 right-4 z-10 rounded-lg border border-white/20 bg-[#090A0C]/72 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.2em] text-[#F2EFE9] uppercase">
            {activePair.rightLabel}
          </span>

          {/* Vertical 1px Divider Line + Accessible Circular Handle */}
          <div
            aria-hidden="false"
            style={{ left: 'var(--split, 50%)' }}
            className="pointer-events-none absolute inset-y-0 z-20 w-px -translate-x-1/2 bg-white/80"
          >
            <button
              ref={handleRef}
              type="button"
              role="slider"
              data-curtain-handle
              aria-label={`Compare ${activePair.leftLabel} and ${activePair.rightLabel} for ${activePair.pillLabel}`}
              aria-valuemin={5}
              aria-valuemax={95}
              aria-valuenow={50}
              onKeyDown={onHandleKeyDown}
              onPointerDown={(e) => {
                // Ensure keyboard focus + seamless drag when grabbing directly on the handle
                e.currentTarget.focus({ preventScroll: true });
              }}
              className="pointer-events-auto absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-white/45 bg-[#090A0C]/88 text-[#F2EFE9] transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <MoveHorizontal className="h-4 w-4" strokeWidth={1.25} />
            </button>
          </div>

          {/* Bottom Calibrated Scrim + Caption */}
          <div className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-3 px-4 pt-12 pb-4 sm:px-6 sm:pb-5">
            <p className="max-w-xl font-serif text-base leading-snug italic text-[#F2EFE9]/95 sm:text-xl">
              {activePair.caption}
            </p>
            <button
              type="button"
              data-cursor="magnetic"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                openSpot(activePair.spot.id);
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-[#090A0C]/80 px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.16em] text-[#F2EFE9] uppercase transition-colors hover:border-white/55 hover:bg-[#090A0C]"
            >
              <span>Open Dossier</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.25} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
});
