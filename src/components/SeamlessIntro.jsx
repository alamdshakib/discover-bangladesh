import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';
import { BANGLADESH_EXTERIOR_BORDER, bangladeshDivisions, getImageSrc } from '@utils';
import { BrandLogoMark } from './BrandLogoMark.jsx';

const HERO_SPOT_ID = 'sajek-valley';
const DHAKA_GEO_ANCHOR = [90.4125, 23.8103];

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function decodeImage(src, { highPriority = false } = {}) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (highPriority) img.fetchPriority = 'high';

    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      resolve(ok && img.naturalWidth > 0 ? img : null);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode()
          .then(() => done(true))
          .catch(() => done(img.naturalWidth > 0));
      } else {
        done(true);
      }
    };
    img.onerror = () => done(false);
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode()
          .then(() => done(true))
          .catch(() => done(true));
      } else {
        done(true);
      }
    }
  });
}

/**
 * 2.9-second GPU-Only "Cartographic Lens" Opening Intro (`z-[95]`):
 * - Beat 1 (0.00s -> 1.05s): Architectural corner coordinates fade in, real `d3-geo`
 *   Bangladesh contour draws smoothly (`strokeDashoffset`, `1.25px`), crimson Dhaka
 *   pinpoint scales cleanly (`0 -> 1`, zero pulsing), hairline progress bar & `00 -> 100`.
 * - Beat 2 (0.95s -> 1.95s): Exact Hero landscape illuminates inside the static-bounds
 *   Bangladesh silhouette while `BrandLogoMark` + `DISCOVER BANGLADESH` / `বাংলাদেশ`
 *   rise from masked baselines (`expo.out`).
 * - Beat 3 (1.95s -> 2.90s): Lockup exhales; map silhouette gently expands & dissolves
 *   (`scale: 1 -> 1.38, opacity: 0`) as a single-layer GPU-friendly circular aperture blooms
 *   (`circle(0% -> 150%)`) from the exact center of Bangladesh, counter-scaling the Hero
 *   photo (`1.09 -> 1.04`) and handing momentum (`-=0.45`) directly to Navbar + Hero.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);
  const [readyToPlay, setReadyToPlay] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth || 1440 : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight || 900 : 900,
  }));

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);

  useScrollLock(visible && scrollLocked);

  useEffect(() => {
    if (!visible) return undefined;
    let rafId = 0;
    const updateSize = () => {
      rafId = 0;
      setViewport((prev) => {
        const nextW = window.innerWidth || prev.w;
        const nextH = window.innerHeight || prev.h;
        if (prev.w === nextW && prev.h === nextH) return prev;
        return { w: nextW, h: nextH };
      });
    };
    const onResize = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(updateSize);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [visible]);

  const heroUrl = useMemo(() => {
    const heroSpot = spotsData.find((s) => s.id === HERO_SPOT_ID) ?? spotsData[0];
    const variant = viewport.w < 768 ? 'card' : 'full';
    return getImageSrc(resolveHeroUrl(heroSpot), variant);
  }, [viewport.w]);

  const mapGeometry = useMemo(() => {
    const vw = Math.max(viewport.w, 320);
    const vh = Math.max(viewport.h, 480);
    const isDesktop = vw >= 768;

    const mapH = isDesktop
      ? Math.min(Math.max(270, Math.round(vh * 0.43)), 470)
      : Math.min(Math.max(220, Math.round(vh * 0.36)), 320);
    const mapW = Math.round(mapH * 0.8);
    const x0 = Math.round((vw - mapW) / 2);
    const y0 = Math.round(vh * (isDesktop ? 0.12 : 0.125));

    const projection = geoMercator().fitExtent(
      [
        [x0, y0],
        [x0 + mapW, y0 + mapH],
      ],
      bangladeshDivisions
    );
    const pathGen = geoPath(projection);

    const fillPathD = pathGen(bangladeshDivisions) || '';
    const outlinePathD = pathGen(BANGLADESH_EXTERIOR_BORDER) || '';
    const projectedDhaka = projection(DHAKA_GEO_ANCHOR) || [vw / 2, y0 + mapH * 0.5];
    const dhakaX = Number(projectedDhaka[0].toFixed(1));
    const dhakaY = Number(projectedDhaka[1].toFixed(1));
    const bloomPctX = Number(((dhakaX / vw) * 100).toFixed(2));
    const bloomPctY = Number(((dhakaY / vh) * 100).toFixed(2));

    return {
      vw,
      vh,
      x0,
      y0,
      mapW,
      mapH,
      lockupTop: Math.round(y0 + mapH + (isDesktop ? 28 : 20)),
      fillPathD,
      outlinePathD,
      dhakaX,
      dhakaY,
      bloomPctX,
      bloomPctY,
    };
  }, [viewport.w, viewport.h]);

  const fireReveal = useCallback(() => {
    window.__dbIntroParting = true;
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-part'));
      window.dispatchEvent(new CustomEvent('db:intro-reveal'));
    });
  }, []);

  const fireHandoff = useCallback(() => {
    fireReveal();
    if (handoffFiredRef.current) return;
    handoffFiredRef.current = true;
    window.__dbIntroState = 'done';
    window.__dbIntroDone = true;
    setScrollLocked(false);
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-done'));
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireReveal]);

  const finishIntro = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    fireHandoff();
    queueMicrotask(() => {
      setVisible(false);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireHandoff]);

  useEffect(() => {
    const onReplay = () => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      tlRef.current?.kill();
      tlRef.current = null;
      exitedRef.current = false;
      revealFiredRef.current = false;
      handoffFiredRef.current = false;

      window.__dbIntroState = 'playing';
      window.__dbIntroParting = true;
      window.__dbIntroRevealed = false;
      window.__dbIntroDone = false;

      setScrollLocked(true);
      setReadyToPlay(true);
      setVisible(true);
      setReplayNonce((n) => n + 1);
    };

    window.addEventListener('db:intro-replay', onReplay);
    return () => window.removeEventListener('db:intro-replay', onReplay);
  }, []);

  useEffect(() => {
    if (!visible) {
      fireHandoff();
    }
  }, [visible, fireHandoff]);

  // Hard 5.2s failsafe guarantees Lenis unlock on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5200);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, replayNonce, finishIntro]);

  const handleSkip = useCallback(() => {
    if (exitedRef.current) return;
    tlRef.current?.kill();

    const root = rootRef.current;
    if (!root || window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return;
    }

    fireReveal();
    gsap.to(root, {
      opacity: 0,
      duration: 0.28,
      ease: 'power2.out',
      force3D: true,
      onComplete: finishIntro,
    });
  }, [fireReveal, finishIntro]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleSkip]);

  // Pre-decode Guard: fonts + exact Page 1 Hero photo (capped at 850ms)
  useEffect(() => {
    if (!visible) return undefined;
    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;

    const fontsReady = document.fonts?.ready
      ? document.fonts.ready.catch(() => {})
      : Promise.resolve();
    const heroReady = decodeImage(heroUrl, { highPriority: true });
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 850);
    });

    Promise.race([Promise.all([fontsReady, heroReady]), capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;
      setReadyToPlay(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [visible, heroUrl, finishIntro]);

  // Initial resting geometry before timeline ticks
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const corners = root.querySelectorAll('[data-intro-corner]');
      const mapStage = root.querySelector('[data-intro-map-stage]');
      const mapPhoto = root.querySelector('[data-intro-map-photo]');
      const outlinePath = root.querySelector('[data-intro-outline-path]');
      const dhakaPin = root.querySelector('[data-intro-dhaka-pin]');
      const lockupItems = root.querySelectorAll('[data-intro-lockup-item]');
      const progressBar = root.querySelector('[data-intro-progress-bar]');
      const telemetryItems = root.querySelectorAll('[data-intro-telemetry]');
      const apertureBloom = root.querySelector('[data-intro-aperture-bloom]');
      const bloomPhoto = root.querySelector('[data-intro-bloom-photo]');
      const counterEl = root.querySelector('[data-intro-counter]');

      gsap.set(root, { opacity: replayNonce > 0 ? 0 : 1, force3D: true });
      gsap.set(corners, { opacity: 0, y: 6, force3D: true });
      gsap.set(mapStage, { scale: 1, opacity: 1, transformOrigin: `${mapGeometry.bloomPctX}% ${mapGeometry.bloomPctY}%`, force3D: true });
      gsap.set(mapPhoto, { opacity: 0, scale: 1.06, transformOrigin: '50% 50%', force3D: true });
      gsap.set(dhakaPin, { scale: 0, transformOrigin: '50% 50%', force3D: true });
      gsap.set(lockupItems, { yPercent: 105, opacity: 0, force3D: true });
      gsap.set(progressBar, { scaleX: 0, transformOrigin: 'left center', force3D: true });
      gsap.set(telemetryItems, { opacity: 0.85, y: 0, force3D: true });
      gsap.set(bloomPhoto, { scale: 1.09, force3D: true });

      if (apertureBloom) {
        apertureBloom.style.clipPath = `circle(0% at ${mapGeometry.bloomPctX}% ${mapGeometry.bloomPctY}%)`;
      }

      if (outlinePath) {
        const totalLen = Math.max(outlinePath.getTotalLength?.() || 1800, 1);
        gsap.set(outlinePath, {
          strokeDasharray: totalLen,
          strokeDashoffset: totalLen,
          opacity: 0.95,
        });
      }
      if (counterEl) counterEl.textContent = '00';
    }, rootRef);
    return () => ctx.revert();
  }, [visible, replayNonce, mapGeometry]);

  // 2.9s Weighted Cartographic Lens Master Timeline
  useLayoutEffect(() => {
    if (!visible || !readyToPlay || !rootRef.current) return undefined;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    exitedRef.current = false;
    revealFiredRef.current = false;
    handoffFiredRef.current = false;
    window.__dbIntroState = 'playing';
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = false;
    window.__dbIntroDone = false;

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const corners = root.querySelectorAll('[data-intro-corner]');
      const mapStage = root.querySelector('[data-intro-map-stage]');
      const mapPhoto = root.querySelector('[data-intro-map-photo]');
      const outlinePath = root.querySelector('[data-intro-outline-path]');
      const dhakaPin = root.querySelector('[data-intro-dhaka-pin]');
      const lockupItems = root.querySelectorAll('[data-intro-lockup-item]');
      const progressBar = root.querySelector('[data-intro-progress-bar]');
      const telemetryItems = root.querySelectorAll('[data-intro-telemetry]');
      const skipBtn = root.querySelector('[data-intro-skip]');
      const apertureBloom = root.querySelector('[data-intro-aperture-bloom]');
      const bloomPhoto = root.querySelector('[data-intro-bloom-photo]');
      const counterEl = root.querySelector('[data-intro-counter]');

      const progressProxy = { value: 0 };
      const bloomProxy = { r: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      const t0 = replayNonce > 0 ? 0.16 : 0;

      if (replayNonce > 0) {
        tl.to(root, { opacity: 1, duration: 0.15, ease: 'power2.out', force3D: true }, 0);
        tl.call(
          () => {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            ScrollTrigger.refresh();
          },
          null,
          0.15
        );
      }

      /* BEAT 1 — Precision Map Silhouette & Editorial Framing (0.00s -> 1.05s) */
      tl.to(
        corners,
        {
          opacity: 0.72,
          y: 0,
          duration: 0.6,
          stagger: 0.06,
          ease: 'expo.out',
          force3D: true,
        },
        t0
      );

      if (outlinePath) {
        tl.to(
          outlinePath,
          {
            strokeDashoffset: 0,
            duration: 1.0,
            ease: 'power3.inOut',
          },
          t0 + 0.04
        );
      }

      tl.to(
        dhakaPin,
        {
          scale: 1,
          duration: 0.55,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 0.42
      );

      tl.to(
        progressBar,
        {
          scaleX: 1,
          duration: 1.88,
          ease: 'power2.inOut',
          force3D: true,
        },
        t0 + 0.04
      );

      if (counterEl) {
        tl.to(
          progressProxy,
          {
            value: 100,
            duration: 1.88,
            ease: 'power2.inOut',
            onUpdate: () => {
              counterEl.textContent = String(Math.round(progressProxy.value)).padStart(2, '0');
            },
          },
          t0 + 0.04
        );
      }

      /* BEAT 2 — Living Interior Glow & Bespoke Logo Lockup (0.95s -> 1.95s) */
      tl.to(
        mapPhoto,
        {
          opacity: 0.92,
          scale: 1.0,
          duration: 0.85,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 0.95
      );

      if (outlinePath) {
        tl.to(
          outlinePath,
          {
            opacity: 0.45,
            duration: 0.65,
            ease: 'power2.out',
          },
          t0 + 1.0
        );
      }

      tl.to(
        lockupItems,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.07,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 0.98
      );

      /* BEAT 3 — Silky Aperture Bloom into Live Hero (1.95s -> 2.90s) */
      tl.to(
        [...lockupItems, ...corners, ...telemetryItems, skipBtn],
        {
          y: -10,
          opacity: 0,
          duration: 0.32,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 1.95
      );

      const bloomAt = t0 + 1.98;
      const bloomDuration = 0.95;

      tl.to(
        mapStage,
        {
          scale: 1.38,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.inOut',
          force3D: true,
        },
        bloomAt
      );

      if (apertureBloom) {
        tl.to(
          bloomProxy,
          {
            r: 150,
            duration: bloomDuration,
            ease: 'power4.inOut',
            onUpdate: () => {
              apertureBloom.style.clipPath = `circle(${bloomProxy.r.toFixed(2)}% at ${mapGeometry.bloomPctX}% ${mapGeometry.bloomPctY}%)`;
            },
          },
          bloomAt
        );
      }

      tl.to(
        bloomPhoto,
        {
          scale: 1.04,
          duration: bloomDuration,
          ease: 'power4.inOut',
          force3D: true,
        },
        bloomAt
      );

      // Momentum handoff ("-=0.45") directly into the aperture bloom's tail
      tl.call(fireReveal, null, bloomAt + bloomDuration - 0.45);

      // Clean pixel-identical cross-dissolve into live Hero
      tl.to(
        root,
        {
          opacity: 0,
          duration: 0.16,
          ease: 'power2.out',
          force3D: true,
        },
        bloomAt + bloomDuration - 0.04
      );
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, mapGeometry, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="cartographic-lens"
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#07080A] select-none"
    >
      {/* Layer 1: Architectural Corner Coordinates */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-5 top-5 z-[4] flex items-center justify-between font-mono text-[10px] tracking-[0.22em] text-white/65 uppercase tabular-nums sm:inset-x-10 sm:top-7"
      >
        <span data-intro-corner>23.6850° N · BENGAL DELTA</span>
        <span data-intro-corner>90.3563° E · 08 DIVISIONS</span>
      </div>

      {/* Layer 2: Static-Bounds Cartographic Map Stage (zero giant SVG mask zoom) */}
      <div
        data-intro-map-stage
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] will-change-transform"
      >
        <svg
          viewBox={`0 0 ${mapGeometry.vw} ${mapGeometry.vh}`}
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <defs>
            <clipPath id="db-cartographic-fill-clip">
              <path d={mapGeometry.fillPathD} />
            </clipPath>
          </defs>

          {/* Subtle living Hero photograph glowing softly inside real Bangladesh silhouette */}
          <g clipPath="url(#db-cartographic-fill-clip)">
            <image
              data-intro-map-photo
              href={heroUrl}
              x={mapGeometry.x0}
              y={mapGeometry.y0}
              width={mapGeometry.mapW}
              height={mapGeometry.mapH}
              preserveAspectRatio="xMidYMid slice"
            />
          </g>

          {/* Real d3-geo exterior national boundary drawn smoothly via strokeDashoffset */}
          <path
            data-intro-outline-path
            d={mapGeometry.outlinePathD}
            fill="none"
            stroke="#F5F5F4"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Subtle muted-crimson Dhaka pinpoint (scale 0 -> 1, zero pulsing) */}
          <circle
            data-intro-dhaka-pin
            cx={mapGeometry.dhakaX}
            cy={mapGeometry.dhakaY}
            r="3.4"
            fill="#C8102E"
          />
        </svg>
      </div>

      {/* Layer 3: Bespoke Custom Logo Mark & Masked Editorial Brand Lockup */}
      <div
        data-intro-lockup
        className="pointer-events-none fixed inset-x-0 z-[4] flex flex-col items-center px-6 text-center"
        style={{ top: `${mapGeometry.lockupTop}px` }}
      >
        <div className="overflow-hidden pb-1">
          <div data-intro-lockup-item className="flex justify-center will-change-transform">
            <BrandLogoMark size={44} className="text-[#F5F5F4]" />
          </div>
        </div>

        <div className="mt-3.5 overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <p
            data-intro-lockup-item
            className="text-[13px] font-medium uppercase tracking-[0.34em] leading-[1.15] text-[#F5F5F4] will-change-transform md:text-[15px]"
          >
            DISCOVER BANGLADESH
          </p>
        </div>

        <div className="mt-2.5 overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <div
            data-intro-lockup-item
            className="flex flex-wrap items-center justify-center gap-3 text-white/75 will-change-transform"
          >
            <span
              className="text-[15px] font-medium leading-[1.35] tracking-[0.06em] text-[#F5F5F4]/90 md:text-[17px]"
              style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
            >
              বাংলাদেশ
            </span>
            <span className="h-3 w-px bg-white/25" aria-hidden="true" />
            <span className="font-mono text-[10px] tracking-[0.22em] text-white/65">
              VISUAL ATLAS · 2026
            </span>
          </div>
        </div>
      </div>

      {/* Layer 4: Quiet Bottom Hairline Progress Rail, Counter & Skip Control */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[5] px-5 sm:bottom-7 sm:px-10">
        <div className="mb-3 flex items-center justify-between">
          <span
            data-intro-telemetry
            className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/60"
          >
            CARTOGRAPHIC ATLAS
          </span>

          <span
            data-intro-telemetry
            data-intro-counter
            className="font-mono text-[11px] font-medium tracking-[0.22em] text-white/75 tabular-nums"
          >
            00
          </span>

          <button
            type="button"
            data-intro-skip
            onClick={handleSkip}
            aria-label="Skip intro"
            className="pointer-events-auto rounded-md px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white opacity-55 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:text-[11px]"
          >
            Skip
          </button>
        </div>

        <div data-intro-telemetry className="h-px w-full overflow-hidden bg-white/12">
          <div
            data-intro-progress-bar
            className="h-full w-full origin-left bg-[#F5F5F4]/75 will-change-transform"
          />
        </div>
      </div>

      {/* Layer 5: Single-Layer GPU Circular Aperture Bloom into Exact Page 1 Hero */}
      <div
        data-intro-aperture-bloom
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[6] overflow-hidden will-change-[clip-path]"
        style={{ clipPath: `circle(0% at ${mapGeometry.bloomPctX}% ${mapGeometry.bloomPctY}%)` }}
      >
        <div className="relative h-full w-full md:-inset-4 md:absolute">
          <div data-intro-bloom-photo className="relative h-full w-full will-change-transform">
            <img
              src={heroUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.62) 0%, rgba(10, 10, 11, 0.34) 42%, rgba(10, 10, 11, 0.48) 72%, rgba(10, 10, 11, 0.90) 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0.14) 30%, rgba(10, 10, 11, 0.72) 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
