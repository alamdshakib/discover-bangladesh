import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Eye, MapPin } from 'lucide-react';
import { BANGLADESH_DIVISIONS, SECTION_IDS } from '@data';
import { useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';
import { formatCoordinates, getImageSrc } from '@utils';

const DUAL_REALM_SPEC = [
  {
    id: 'lalbagh-fort',
    rawLabel: 'MONOCHROME · ARCHITECTURAL FORM',
    colorLabel: 'GOLDEN HOUR · MUGHAL SANDSTONE',
    note: 'Carved Mughal arches revealed through timeless geometry and warm Old Dhaka dusk.',
  },
  {
    id: 'sajek-valley',
    rawLabel: 'MONOCHROME · RIDGE CONTOURS',
    colorLabel: 'DAWN LIGHT · KASALONG CLOUD SEA',
    note: 'Monsoon vapor lifts into emerald highlands as first light ignites Ruilui ridges.',
  },
  {
    id: 'coxs-bazar',
    rawLabel: 'MONOCHROME · TIDAL HORIZON',
    colorLabel: 'AMBER DUSK · BAY OF BENGAL',
    note: 'Minimal silver surf transforms into molten bronze along 120 km of unbroken sand.',
  },
  {
    id: 'sundarbans',
    rawLabel: 'MONOCHROME · MANGROVE CANOPY',
    colorLabel: 'EMERALD SILT · TIDAL DELTA',
    note: 'Roots and tides woven across the world’s largest estuarine mangrove labyrinth.',
  },
];

/**
 * Obsidian Split-Screen Interactive Cursor X-Ray Mask ("The Dual Realm"):
 * - Base Layer: High-contrast monochrome photograph.
 * - Top Layer: Vibrant Golden Hour color layer revealed strictly inside an inertial
 *   `gsap.quickTo` radial spotlight mask (`--mx`, `--my`, `--mr`), expanding on press
 *   and shrinking cleanly on pointer leave, with touch-drag fallback for mobile devices.
 * - Strictly zero `skewY`, zero `skewX`, zero 3D tilt wobble.
 */
export function DualRealmReveal() {
  const { spots, openSpot } = useShowcase();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const items = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return DUAL_REALM_SPEC.map((spec, idx) => {
      const spot = byId[spec.id] ?? spots[idx] ?? spots[0];
      return { ...spec, spot };
    }).filter((entry) => Boolean(entry.spot));
  }, [spots]);

  const activeItem = items[selectedIdx] ?? items[0];
  const activeSpot = activeItem?.spot;

  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const revealLayerRef = useRef(null);
  const lensRingRef = useRef(null);
  const swapWrapRef = useRef(null);
  const hasMountedSwapRef = useRef(false);

  const proxyRef = useRef({ x: 260, y: 190, r: 0 });
  const quickRef = useRef(null);

  const atlasBtnRef = useMagnetic({ strengthX: 12, strengthY: 8 });
  const mapBtnRef = useMagnetic({ strengthX: 10, strengthY: 7 });

  const syncMaskStyles = () => {
    const { x, y, r } = proxyRef.current;
    const xPx = `${x.toFixed(1)}px`;
    const yPx = `${y.toFixed(1)}px`;
    const rPx = `${Math.max(0, r).toFixed(1)}px`;

    const layer = revealLayerRef.current;
    if (layer) {
      layer.style.setProperty('--mx', xPx);
      layer.style.setProperty('--my', yPx);
      layer.style.setProperty('--mr', rPx);
      const mask = `radial-gradient(circle ${rPx} at ${xPx} ${yPx}, #000 58%, transparent 100%)`;
      layer.style.maskImage = mask;
      layer.style.webkitMaskImage = mask;
    }

    const ring = lensRingRef.current;
    if (ring) {
      const diameter = Math.max(0, r * 2);
      ring.style.width = `${diameter.toFixed(1)}px`;
      ring.style.height = `${diameter.toFixed(1)}px`;
      ring.style.transform = `translate3d(${xPx}, ${yPx}, 0) translate(-50%, -50%)`;
      ring.style.opacity = r > 8 ? '1' : '0';
    }
  };

  // Entrance + GSAP quickTo Spotlight Trackers
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return undefined;

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const rect = canvas.getBoundingClientRect();
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

    proxyRef.current = {
      x: (rect.width || 620) * 0.5,
      y: (rect.height || 420) * 0.48,
      r: reduce || isCoarsePointer ? 110 : 0,
    };
    syncMaskStyles();

    const ctx = gsap.context(() => {
      if (!reduce) {
        const reveals = section.querySelectorAll('[data-dual-reveal]');
        gsap.fromTo(
          reveals,
          { y: 26, opacity: 0 },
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
              start: 'top 84%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      quickRef.current = {
        x: gsap.quickTo(proxyRef.current, 'x', {
          duration: reduce ? 0.01 : 0.35,
          ease: 'power3.out',
          onUpdate: syncMaskStyles,
        }),
        y: gsap.quickTo(proxyRef.current, 'y', {
          duration: reduce ? 0.01 : 0.35,
          ease: 'power3.out',
          onUpdate: syncMaskStyles,
        }),
        r: gsap.quickTo(proxyRef.current, 'r', {
          duration: reduce ? 0.01 : 0.4,
          ease: 'power3.out',
          onUpdate: syncMaskStyles,
        }),
      };
    }, sectionRef);

    return () => {
      quickRef.current = null;
      ctx.revert();
    };
  }, []);

  // Subtle crossfade when switching selected destination pill
  useEffect(() => {
    if (!hasMountedSwapRef.current) {
      hasMountedSwapRef.current = true;
      return;
    }
    const wrap = swapWrapRef.current;
    if (!wrap || window.matchMedia(MEDIA.reduceMotion).matches) return;
    gsap.fromTo(
      wrap,
      { opacity: 0.35, scale: 1.03 },
      { opacity: 1, scale: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto' }
    );
  }, [activeSpot?.id]);

  const toLocalCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handlePointerEnter = (e) => {
    const { x, y } = toLocalCoords(e);
    proxyRef.current.x = x;
    proxyRef.current.y = y;
    syncMaskStyles();
    quickRef.current?.r(145);
  };

  const handlePointerMove = (e) => {
    const { x, y } = toLocalCoords(e);
    quickRef.current?.x(x);
    quickRef.current?.y(y);
    if (proxyRef.current.r < 120) quickRef.current?.r(145);
  };

  const handlePointerDown = (e) => {
    const { x, y } = toLocalCoords(e);
    quickRef.current?.x(x);
    quickRef.current?.y(y);
    quickRef.current?.r(188);
  };

  const handlePointerUp = () => {
    if (window.matchMedia('(pointer: coarse)').matches) {
      quickRef.current?.r(115);
    } else {
      quickRef.current?.r(145);
    }
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType === 'touch') {
      quickRef.current?.r(110);
      return;
    }
    quickRef.current?.r(0);
  };

  if (!activeSpot) return null;

  const photoSrc = getImageSrc(activeSpot.images.cover, 'full');

  return (
    <section
      ref={sectionRef}
      data-dual-realm
      aria-label="The Dual Realm interactive X-ray showcase"
      className="relative overflow-x-clip border-t border-white/10 bg-[#050507] px-3 py-16 text-white sm:px-5 sm:py-24 lg:py-28"
    >
      {/* Subtle obsidian atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(50% 45% at 24% 48%, rgba(245, 158, 11, 0.12), transparent 72%), radial-gradient(46% 42% at 82% 28%, rgba(16, 185, 129, 0.1), transparent 74%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1600px]">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* LEFT COLUMN: Interactive Dual-Layer Monochrome / Golden Hour Canvas */}
          <div data-dual-reveal className="lg:col-span-7">
            <div
              ref={canvasRef}
              data-dual-canvas
              onPointerEnter={handlePointerEnter}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              className="group relative aspect-[4/3] w-full touch-pan-y cursor-crosshair overflow-hidden rounded-[24px] border border-white/15 bg-[#0b0d12] shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)] select-none sm:aspect-[16/11]"
            >
              <div ref={swapWrapRef} className="relative h-full w-full will-change-[transform,opacity]">
                {/* Base Monochrome Layer */}
                <img
                  src={photoSrc}
                  alt={`${activeSpot.name} — monochrome surface layer`}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover grayscale contrast-[1.2] brightness-[0.86]"
                />

                {/* Top Hidden Golden Hour Color Layer Revealed Inside Cursor Spotlight Mask */}
                <div
                  ref={revealLayerRef}
                  data-dual-reveal-layer
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <img
                    src={photoSrc}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-cover saturate-[1.32] contrast-[1.06] brightness-[1.05]"
                  />
                  {/* Subtle Golden Hour highlight badge visible inside the spotlight beam */}
                  <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-500/85 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.2em] text-[#050507] uppercase shadow-lg">
                    {activeItem.colorLabel}
                  </span>
                </div>
              </div>

              {/* Subtle Cursor Lens Reticle Ring */}
              <div
                ref={lensRingRef}
                data-dual-lens-ring
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 rounded-full border border-white/55 opacity-0 shadow-[0_0_24px_rgba(255,255,255,0.28)]"
              />

              {/* Vignette */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25"
              />

              {/* Top-Left Raw Layer Badge */}
              <span className="pointer-events-none absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/80 uppercase backdrop-blur-md">
                {activeItem.rawLabel}
              </span>

              {/* Top-Right Open Guide Pill */}
              <button
                type="button"
                data-cursor="magnetic"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => openSpot(activeSpot.id)}
                className="absolute top-4 right-4 z-10 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:border-white/50 hover:bg-white hover:text-[#050507] active:scale-95"
              >
                <span>Open Guide</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>

              {/* Bottom Caption + Hover / Drag Cue */}
              <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-amber-300 uppercase">
                    <MapPin className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                    <span>
                      {activeSpot.district} · {formatCoordinates(activeSpot.coordinates)}
                    </span>
                  </p>
                  <p className="mt-1 truncate font-display text-lg font-bold text-white sm:text-xl">
                    {activeSpot.name}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-white/85 uppercase backdrop-blur-md">
                  <Eye className="h-3 w-3 text-amber-300" strokeWidth={2.2} aria-hidden="true" />
                  <span className="hidden sm:inline">Move or Hold to Illuminate</span>
                  <span className="sm:hidden">Drag to Reveal</span>
                </span>
              </div>
            </div>

            {/* 4 Clickable Destination Switcher Pills Below Canvas */}
            <div
              role="group"
              aria-label="Choose Dual Realm spotlight destination"
              className="no-scrollbar mt-3.5 flex items-center gap-2 overflow-x-auto pb-1"
            >
              {items.map((entry, idx) => {
                const selected = idx === selectedIdx;
                return (
                  <button
                    key={entry.spot.id}
                    type="button"
                    data-dual-selector={entry.spot.id}
                    data-cursor="magnetic"
                    aria-pressed={selected}
                    onClick={() => setSelectedIdx(idx)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-200 active:scale-95 ${
                      selected
                        ? 'border-white bg-white text-[#050507] shadow-md'
                        : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-white/35 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        selected ? 'text-[#050507]/60' : 'text-amber-300/80'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span>{entry.spot.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Editorial Lockup + 2x2 Monospace Specs + Magnetic CTA */}
          <div className="lg:col-span-5">
            <p
              data-dual-reveal
              className="font-mono text-[11px] font-bold tracking-[0.26em] text-amber-300/90 uppercase"
            >
              Dual Realm · Interactive X-Ray
            </p>

            <h2
              data-dual-reveal
              className="mt-3 font-display leading-[1.08] font-black tracking-[-0.045em] text-white"
              style={{ fontSize: 'clamp(2.2rem, 4.4vw, 4.1rem)' }}
            >
              THE DUAL NATURE
              <span
                className="mt-1 block bg-clip-text pb-[0.12em] -mb-[0.12em] text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(120deg, #fde68a 0%, #f59e0b 48%, #34d399 100%)',
                  WebkitBackgroundClip: 'text',
                }}
              >
                TWO SIDES OF BENGAL
              </span>
            </h2>

            <p data-dual-reveal className="mt-4 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
              Every monument and landscape in Bangladesh lives twice — once in austere architectural form, and again
              when monsoon light, ocean spray, or twilight warmth transforms every surface. {activeItem.note}
            </p>

            {/* Minimal 2x2 Monospace Spec Grid */}
            <div
              data-dual-reveal
              className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/10"
            >
              {[
                { label: `${spots.length} DESTINATIONS`, detail: 'Curated visual archive' },
                { label: `0${BANGLADESH_DIVISIONS.length} DIVISIONS`, detail: 'Cross-delta coverage' },
                { label: 'LIVE TELEMETRY', detail: 'Open-Meteo + BST clock' },
                { label: 'VISUAL ATLAS', detail: 'Edition 2026 showcase' },
              ].map((spec) => (
                <div key={spec.label} className="bg-[#080a0f] p-4 sm:p-5">
                  <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-white uppercase sm:text-xs">
                    {spec.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">{spec.detail}</p>
                </div>
              ))}
            </div>

            {/* Sleek Magnetic CTA */}
            <div data-dual-reveal className="mt-7 flex flex-wrap items-center gap-3">
              <button
                ref={atlasBtnRef}
                type="button"
                data-dual-cta
                data-cursor="magnetic"
                onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 })}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#050507] shadow-[0_14px_34px_-12px_rgba(255,255,255,0.35)] transition hover:bg-amber-200 active:scale-95"
              >
                <span>Explore Full Atlas</span>
                <ArrowDown className="h-4 w-4" strokeWidth={2.2} />
              </button>

              <button
                ref={mapBtnRef}
                type="button"
                data-cursor="magnetic"
                onClick={() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-5 text-sm font-semibold text-white transition hover:border-white/45 hover:bg-white/10 active:scale-95"
              >
                <span>Coordinate Map</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
