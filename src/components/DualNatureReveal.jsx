import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Eye, MapPin } from 'lucide-react';
import { BANGLADESH_DIVISIONS, SECTION_IDS } from '@data';
import { useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';
import { formatCoordinates, getImageSrc } from '@utils';

const DUAL_NATURE_SPEC = [
  {
    id: 'sajek-valley',
    pillLabel: 'Sajek',
    rawLabel: 'MONOCHROME · HIGHLAND MIST',
    colorLabel: 'DAWN LIGHT · KASALONG CLOUD SEA',
  },
  {
    id: 'coxs-bazar',
    pillLabel: "Cox's Bazar",
    rawLabel: 'MONOCHROME · TIDAL HORIZON',
    colorLabel: 'GOLDEN HOUR · BAY OF BENGAL',
  },
  {
    id: 'sundarbans',
    pillLabel: 'Sundarbans',
    rawLabel: 'MONOCHROME · MANGROVE CANOPY',
    colorLabel: 'LIVING DELTA · BIOSPHERE',
  },
  {
    id: 'lalbagh-fort',
    fallbackId: 'paharpur-buddhist-vihara',
    pillLabel: 'Heritage',
    rawLabel: 'MONOCHROME · ANCIENT STONE',
    colorLabel: 'TERRACOTTA DUSK · LIVING HISTORY',
  },
];

const TRAIL_RADII_FACTORS = [0.72, 0.56, 0.42, 0.3, 0.2];
const TRAIL_SPRING_FACTORS = [0.22, 0.16, 0.12, 0.085, 0.06];

/**
 * Pure-Black (`#000000`) Interactive Split-Screen "THE DUAL NATURE" Showcase:
 * - Left 4:5 vertical portrait pairs a sharp monochrome base with a vibrant color layer
 *   masked by a real SVG gooey metaball (`<feGaussianBlur>` + `<feColorMatrix>`) liquid lens.
 * - `gsap.quickTo` + ticker spring physics deform the fluid blob dynamically along cursor velocity
 *   and smoothly trail micro-droplets before shrinking cleanly back to zero on leave.
 * - Right column displays the stacked studio display lockup, hairline divider, 2x2 monospace specs,
 *   and magnetic Atlas CTA button.
 * - Strictly zero `skewY`, zero `skewX`, and zero 3D card-tilt wobble.
 */
export function DualNatureReveal() {
  const { spots, openSpot } = useShowcase();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [boxSize, setBoxSize] = useState({ w: 480, h: 600 });

  const uid = useId().replace(/:/g, '');
  const gooId = `dual-goo-${uid}`;
  const maskId = `dual-mask-${uid}`;

  const items = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return DUAL_NATURE_SPEC.map((spec, idx) => {
      const spot = byId[spec.id] ?? (spec.fallbackId ? byId[spec.fallbackId] : null) ?? spots[idx] ?? spots[0];
      return { ...spec, spot };
    }).filter((entry) => Boolean(entry.spot));
  }, [spots]);

  const activeItem = items[selectedIdx] ?? items[0];
  const activeSpot = activeItem?.spot;

  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const mainBlobRef = useRef(null);
  const trailRefs = useRef([]);
  const swapWrapRef = useRef(null);
  const hasMountedSwapRef = useRef(false);

  const pointerRef = useRef({
    x: 240,
    y: 300,
    prevX: 240,
    prevY: 300,
    r: 0,
    vx: 0,
    vy: 0,
    angle: 0,
  });
  const trailStateRef = useRef(TRAIL_RADII_FACTORS.map(() => ({ x: 240, y: 300 })));
  const quickRef = useRef(null);

  const atlasBtnRef = useMagnetic({ strengthX: 12, strengthY: 8 });

  // Measure vertical 4:5 portrait container accurately for 1:1 SVG mask coordinates
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // GSAP quickTo + Velocity-Reactive Liquid Metaball Ticker (paused off-screen)
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return undefined;

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const rect = canvas.getBoundingClientRect();
    const initX = (rect.width || 480) * 0.5;
    const initY = (rect.height || 600) * 0.46;
    const initR = reduce || isCoarse ? 78 : 0;

    pointerRef.current = {
      x: initX,
      y: initY,
      prevX: initX,
      prevY: initY,
      r: initR,
      vx: 0,
      vy: 0,
      angle: 0,
    };
    trailStateRef.current = TRAIL_RADII_FACTORS.map(() => ({ x: initX, y: initY }));

    let inView = true;

    const ctx = gsap.context(() => {
      if (!reduce) {
        const reveals = section.querySelectorAll('[data-dual-nature-reveal]');
        gsap.fromTo(
          reveals,
          { y: 28, opacity: 0 },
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
        x: gsap.quickTo(pointerRef.current, 'x', { duration: reduce ? 0.01 : 0.28, ease: 'power3.out' }),
        y: gsap.quickTo(pointerRef.current, 'y', { duration: reduce ? 0.01 : 0.28, ease: 'power3.out' }),
        r: gsap.quickTo(pointerRef.current, 'r', { duration: reduce ? 0.01 : 0.42, ease: 'power3.out' }),
      };

      const renderMetaballs = (time) => {
        if (!inView && pointerRef.current.r <= 0.5) return;

        const ptr = pointerRef.current;
        const dx = ptr.x - ptr.prevX;
        const dy = ptr.y - ptr.prevY;
        ptr.prevX = ptr.x;
        ptr.prevY = ptr.y;

        ptr.vx = ptr.vx * 0.72 + dx * 0.28;
        ptr.vy = ptr.vy * 0.72 + dy * 0.28;
        const speed = Math.hypot(ptr.vx, ptr.vy);

        if (speed > 0.2) {
          ptr.angle = (Math.atan2(ptr.vy, ptr.vx) * 180) / Math.PI;
        }

        const r = Math.max(0, ptr.r);
        canvas.setAttribute('data-liquid-active', r > 8 ? 'true' : 'false');
        canvas.setAttribute('data-liquid-radius', String(Math.round(r)));

        const stretch = reduce ? 1 : Math.min(1.48, 1 + speed * 0.032);
        const squash = 1 / Math.sqrt(stretch);
        const wobbleX = reduce || r < 4 ? 0 : Math.sin(time * 0.0045) * 4.5;
        const wobbleY = reduce || r < 4 ? 0 : Math.cos(time * 0.0038) * 4.5;

        const rx = Math.max(0, r * stretch + wobbleX);
        const ry = Math.max(0, r * squash + wobbleY);

        if (mainBlobRef.current) {
          mainBlobRef.current.setAttribute('cx', ptr.x.toFixed(1));
          mainBlobRef.current.setAttribute('cy', ptr.y.toFixed(1));
          mainBlobRef.current.setAttribute('rx', rx.toFixed(1));
          mainBlobRef.current.setAttribute('ry', ry.toFixed(1));
          mainBlobRef.current.setAttribute(
            'transform',
            `rotate(${ptr.angle.toFixed(1)} ${ptr.x.toFixed(1)} ${ptr.y.toFixed(1)})`
          );
        }

        // Update spring-lagged trailing droplets inside SVG gooey filter
        trailStateRef.current.forEach((node, idx) => {
          const spring = TRAIL_SPRING_FACTORS[idx];
          const prevNode = idx === 0 ? ptr : trailStateRef.current[idx - 1];
          node.x += (prevNode.x - node.x) * spring;
          node.y += (prevNode.y - node.y) * spring;

          const circle = trailRefs.current[idx];
          if (circle) {
            const dropRadius = reduce ? 0 : r * TRAIL_RADII_FACTORS[idx];
            circle.setAttribute('cx', node.x.toFixed(1));
            circle.setAttribute('cy', node.y.toFixed(1));
            circle.setAttribute('r', Math.max(0, dropRadius).toFixed(1));
          }
        });
      };

      const onTick = () => renderMetaballs(performance.now());
      gsap.ticker.add(onTick);

      const io = new IntersectionObserver(
        (entries) => {
          inView = Boolean(entries[0]?.isIntersecting);
        },
        { threshold: 0.01 }
      );
      io.observe(section);

      return () => {
        io.disconnect();
        gsap.ticker.remove(onTick);
      };
    }, sectionRef);

    return () => {
      quickRef.current = null;
      ctx.revert();
    };
  }, []);

  // Subtle crossfade when swapping active destination subject
  useEffect(() => {
    if (!hasMountedSwapRef.current) {
      hasMountedSwapRef.current = true;
      return;
    }
    const wrap = swapWrapRef.current;
    if (!wrap || window.matchMedia(MEDIA.reduceMotion).matches) return;
    gsap.fromTo(wrap, { opacity: 0.35 }, { opacity: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto' });
  }, [activeSpot?.id]);

  const toLocalCoords = (e) => {
    const el = canvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handlePointerEnter = (e) => {
    const { x, y } = toLocalCoords(e);
    pointerRef.current.x = x;
    pointerRef.current.y = y;
    pointerRef.current.prevX = x;
    pointerRef.current.prevY = y;
    trailStateRef.current.forEach((node) => {
      node.x = x;
      node.y = y;
    });
    quickRef.current?.r(108);
  };

  const handlePointerMove = (e) => {
    const { x, y } = toLocalCoords(e);
    quickRef.current?.x(x);
    quickRef.current?.y(y);
    if (pointerRef.current.r < 90) quickRef.current?.r(108);
  };

  const handlePointerDown = (e) => {
    const { x, y } = toLocalCoords(e);
    quickRef.current?.x(x);
    quickRef.current?.y(y);
    quickRef.current?.r(136);
  };

  const handlePointerUp = () => {
    if (window.matchMedia('(pointer: coarse)').matches) {
      quickRef.current?.r(84);
    } else {
      quickRef.current?.r(108);
    }
  };

  const handlePointerLeave = (e) => {
    if (e.pointerType === 'touch') {
      quickRef.current?.r(78);
      return;
    }
    quickRef.current?.r(0);
  };

  if (!activeSpot) return null;

  const photoSrc = getImageSrc(activeSpot.images.cover, 'full');

  return (
    <section
      ref={sectionRef}
      data-dual-nature
      aria-label="The Dual Nature — liquid monochrome to living color reveal"
      className="relative min-h-[85vh] overflow-x-clip border-t border-white/10 bg-[#000000] px-4 py-20 text-white sm:px-8 sm:py-28"
    >
      <div className="relative z-10 mx-auto max-w-[1600px]">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* LEFT COLUMN: 4:5 Vertical Monochrome Portrait + Velocity-Reactive Liquid Metaball Mask */}
          <div data-dual-nature-reveal className="lg:col-span-6">
            <div
              ref={canvasRef}
              data-dual-nature-canvas
              data-liquid-active="false"
              data-liquid-radius="0"
              onPointerEnter={handlePointerEnter}
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              className="relative mx-auto aspect-[4/5] w-full max-w-[520px] cursor-crosshair touch-pan-y overflow-hidden rounded-[24px] border border-white/15 bg-[#06070a] shadow-[0_36px_100px_-28px_rgba(0,0,0,0.98)] select-none"
            >
              <div ref={swapWrapRef} className="relative h-full w-full will-change-[opacity]">
                {/* Sharp Monochrome Base Layer */}
                <img
                  src={photoSrc}
                  alt={`${activeSpot.name} — monochrome layer`}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover grayscale contrast-[1.24] brightness-[0.84]"
                />

                {/* Full-Color Vibrant Reveal Masked via Gooey Metaball SVG Mask */}
                <svg
                  ref={svgRef}
                  aria-hidden="true"
                  viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <defs>
                    <filter id={gooId} x="-35%" y="-35%" width="170%" height="170%">
                      <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur" />
                      <feColorMatrix
                        in="blur"
                        mode="matrix"
                        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
                        result="goo"
                      />
                      <feGaussianBlur in="goo" stdDeviation="2.5" />
                    </filter>

                    <mask id={maskId}>
                      <rect width="100%" height="100%" fill="black" />
                      <g filter={`url(#${gooId})`}>
                        <ellipse ref={mainBlobRef} cx={boxSize.w * 0.5} cy={boxSize.h * 0.46} rx="0" ry="0" fill="white" />
                        {TRAIL_RADII_FACTORS.map((_, idx) => (
                          <circle
                            key={idx}
                            ref={(el) => {
                              trailRefs.current[idx] = el;
                            }}
                            cx={boxSize.w * 0.5}
                            cy={boxSize.h * 0.46}
                            r="0"
                            fill="white"
                          />
                        ))}
                      </g>
                    </mask>
                  </defs>

                  <image
                    href={photoSrc}
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    preserveAspectRatio="xMidYMid slice"
                    mask={`url(#${maskId})`}
                    style={{ filter: 'saturate(1.38) contrast(1.08) brightness(1.06)' }}
                  />
                </svg>
              </div>

              {/* Framing Vignette */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30"
              />

              {/* Top HUD Stamp + Open Guide Pill */}
              <span className="pointer-events-none absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.18em] text-white/80 uppercase backdrop-blur-md">
                {activeItem.rawLabel}
              </span>

              <button
                type="button"
                data-cursor="magnetic"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => openSpot(activeSpot.id)}
                className="absolute top-4 right-4 z-10 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:border-white/50 hover:bg-white hover:text-[#000000] active:scale-95"
              >
                <span>Open Guide</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>

              {/* Bottom Caption & Hover Cue */}
              <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-amber-300 uppercase">
                    <MapPin className="h-3 w-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                    <span className="truncate">
                      {activeSpot.district} · {formatCoordinates(activeSpot.coordinates)}
                    </span>
                  </p>
                  <p className="mt-1 truncate font-display text-lg font-bold text-white sm:text-xl">
                    {activeSpot.name}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.15em] text-white/85 uppercase backdrop-blur-md">
                  <Eye className="h-3 w-3 text-amber-300" strokeWidth={2.2} aria-hidden="true" />
                  <span className="hidden sm:inline">Sweep Cursor</span>
                  <span className="sm:hidden">Drag Lens</span>
                </span>
              </div>
            </div>

            {/* 4 Minimal Switcher Pills Below Portrait */}
            <div
              role="group"
              aria-label="Choose Dual Nature subject"
              className="no-scrollbar mx-auto mt-4 flex max-w-[520px] items-center gap-2 overflow-x-auto pb-1"
            >
              {items.map((entry, idx) => {
                const selected = idx === selectedIdx;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    data-dual-selector={entry.spot.id}
                    data-cursor="magnetic"
                    aria-pressed={selected}
                    onClick={() => setSelectedIdx(idx)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-200 active:scale-95 ${
                      selected
                        ? 'border-white bg-white text-[#000000] shadow-md'
                        : 'border-white/15 bg-white/[0.04] text-white/70 hover:border-white/35 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        selected ? 'text-[#000000]/60' : 'text-amber-300/80'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span>{entry.pillLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Minimal Studio Spec Lockup */}
          <div className="lg:col-span-6">
            <h2
              data-dual-nature-reveal
              className="font-display leading-[1.08] font-black tracking-[-0.045em] uppercase"
              style={{ fontSize: 'clamp(3rem, 6.2vw, 5.6rem)' }}
            >
              <span className="block text-white">THE DUAL</span>
              <span
                className="block bg-clip-text pb-[0.12em] -mb-[0.12em] text-transparent"
                style={{
                  backgroundImage: 'linear-gradient(120deg, #fef08a 0%, #f59e0b 52%, #fb923c 100%)',
                  WebkitBackgroundClip: 'text',
                }}
              >
                NATURE
              </span>
            </h2>

            <div data-dual-nature-reveal className="mt-6 h-px w-full bg-white/15" aria-hidden="true" />

            <p data-dual-nature-reveal className="mt-6 max-w-lg text-base leading-relaxed text-white/75 sm:text-lg">
              Two worlds in one delta — serene monochrome mist and untamed living color.
            </p>

            {/* 2x2 Monospace Studio Spec Grid */}
            <div
              data-dual-nature-reveal
              className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/12"
            >
              {[
                { label: `${spots.length} DESTINATIONS`, note: 'Verified visual archive' },
                { label: `0${BANGLADESH_DIVISIONS.length} DIVISIONS`, note: 'Hills, sea, delta & forts' },
                { label: 'LIVE WEATHER', note: 'Real-time Open-Meteo feed' },
                { label: 'INTERACTIVE ATLAS', note: 'Coordinate projection map' },
              ].map((spec) => (
                <div key={spec.label} className="bg-[#050608] p-4 sm:p-5">
                  <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-white uppercase sm:text-xs">
                    {spec.label}
                  </p>
                  <p className="mt-1 text-xs text-white/50">{spec.note}</p>
                </div>
              ))}
            </div>

            <div data-dual-nature-reveal className="mt-8">
              <button
                ref={atlasBtnRef}
                type="button"
                data-dual-nature-cta
                data-cursor="magnetic"
                onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 })}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#000000] shadow-[0_14px_34px_-12px_rgba(255,255,255,0.35)] transition hover:bg-amber-200 active:scale-95"
              >
                <span>Enter the {spots.length}-Spot Atlas</span>
                <ArrowDown className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
