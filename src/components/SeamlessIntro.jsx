import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { spotsData } from '@data';
import bangladeshDivisions from '@data/bangladeshDivisions.json';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

// Hills · Sea · Forest · Heritage · Tea
const DESKTOP_STRIP_IDS = [
  'nafakhum-waterfall',
  'coxs-bazar',
  'sundarbans',
  'paharpur-buddhist-vihara',
  'sreemangal-tea-gardens',
];
const MOBILE_STRIP_IDS = ['nafakhum-waterfall', 'coxs-bazar', 'sundarbans'];
const HERO_SPOT_ID = 'sajek-valley';

const ATLAS_PROJECTION = geoMercator().fitExtent(
  [
    [18, 18],
    [262, 342],
  ],
  bangladeshDivisions
);
const ATLAS_PATH_GEN = geoPath(ATLAS_PROJECTION);
const BANGLADESH_SVG_PATHS = bangladeshDivisions.features
  .map((feature, idx) => ({
    id: feature.properties?.name ?? `div-${idx}`,
    d: ATLAS_PATH_GEN(feature) || '',
  }))
  .filter((item) => Boolean(item.d));

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function decodeImage(src, highPriority = false) {
  if (!src) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (highPriority) img.fetchPriority = 'high';

    const finish = () => {
      img.onload = null;
      img.onerror = null;
      resolve();
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = src;

    if (img.complete) {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(finish);
      } else {
        finish();
      }
    }
  });
}

/**
 * "Living Atlas 5-Column Cinema Shutter" Opening Intro (`z-[95]`, ~2.94s):
 * - Pre-decode Guard: Awaits `document.fonts.ready` + `img.decode()` for Hero & strip photos (capped at 900ms).
 * - Beat 1 (0.00s -> 0.95s): Architectural crosshair hairlines + real Bangladesh GeoJSON contour draw via
 *   `strokeDashoffset`, paired with `বাংলাদেশ · VISUAL ATLAS` and tabular counter `00 -> 100`.
 * - Beat 2 (0.85s -> 1.95s): 5 vertical cinema strips (`3` on `< 768px` mobile) enter from opposing directions
 *   (`1,3,5` bottom-up; `2,4` top-down) with inner counter-zoom (`1.15 -> 1.04`) and tracked `BANGLADESH` reveal.
 * - Beat 3 (1.88s -> 2.94s): Staggered vertical shutter peel uncovers Page 1's matching Sajek Hero preview
 *   (`scale: 1.10 -> 1.05`), handing tail momentum to `Navbar` & split-character Hero headline.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const { stripSpots, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const variant = isMobileViewport ? 'card' : 'full';
    const ids = isMobileViewport ? MOBILE_STRIP_IDS : DESKTOP_STRIP_IDS;

    const strips = ids
      .map((id) => {
        const spot = byId[id];
        if (!spot) return null;
        return {
          id: spot.id,
          name: spot.name,
          src: getImageSrc(spot.images?.cover ?? '', variant),
        };
      })
      .filter(Boolean);

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    return { stripSpots: strips, heroUrl: resolvedHero, imageVariant: variant };
  }, [isMobileViewport]);

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
    queueMicrotask(() => {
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
    cancelledRef.current = true;
    clearWillChangeRef.current();
    fireHandoff();
    queueMicrotask(() => {
      setVisible(false);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireHandoff]);

  useEffect(() => {
    if (!visible) {
      fireHandoff();
    }
  }, [visible, fireHandoff]);

  // Hard 5.0s failsafe fuse guarantees scroll unlock on stalled networks or backgrounded tabs
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5000);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, finishIntro]);

  const handleSkip = useCallback(() => {
    if (exitedRef.current) return;
    cancelledRef.current = true;
    tlRef.current?.kill();

    const root = rootRef.current;
    if (!root || window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return;
    }

    fireReveal();
    gsap.to(root, {
      opacity: 0,
      duration: 0.22,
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

  // Pre-decode Guard + 3-Beat Living Atlas 5-Column Cinema Shutter (~2.94s)
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;

    cancelledRef.current = false;
    exitedRef.current = false;
    revealFiredRef.current = false;
    handoffFiredRef.current = false;
    window.__dbIntroState = 'playing';
    window.__dbIntroRevealed = false;
    window.__dbIntroDone = false;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    let decodeTimerId = 0;
    let startRafId = 0;

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const heroPreview = root.querySelector('[data-shutter-hero-preview]');
      const heroImg = root.querySelector('[data-shutter-hero-img]');
      const stageBg = root.querySelector('[data-shutter-stage-bg]');
      const crossH = root.querySelector('[data-shutter-cross-h]');
      const crossV = root.querySelector('[data-shutter-cross-v]');
      const mapWrap = root.querySelector('[data-shutter-map-wrap]');
      const outlinePaths = Array.from(root.querySelectorAll('[data-atlas-outline-path]'));
      const strips = Array.from(root.querySelectorAll('[data-shutter-strip]'));
      const stripImgs = Array.from(root.querySelectorAll('[data-shutter-strip-img]'));
      const centerScrim = root.querySelector('[data-shutter-center-scrim]');
      const wordmark = root.querySelector('[data-shutter-wordmark]');
      const telemetryBar = root.querySelector('[data-shutter-telemetry]');
      const telemetryMeta = root.querySelector('[data-shutter-telemetry-meta]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const promotedLayers = [];
      const promote = (el, props) => {
        if (!el) return;
        el.style.willChange = props;
        promotedLayers.push(el);
      };

      const clearWillChange = () => {
        promotedLayers.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };
      clearWillChangeRef.current = clearWillChange;

      // Promote strictly the animated GPU compositor layers
      promote(root, 'opacity');
      promote(heroPreview, 'opacity');
      promote(heroImg, 'transform');
      promote(crossH, 'transform');
      promote(crossV, 'transform');
      promote(mapWrap, 'transform, opacity');
      strips.forEach((el) => promote(el, 'transform'));
      stripImgs.forEach((el) => promote(el, 'transform'));
      promote(wordmark, 'transform, opacity');

      // Compute SVG dash lengths once up front for smooth 60fps strokeDashoffset draw
      outlinePaths.forEach((path) => {
        try {
          const len = Math.max(1, path.getTotalLength());
          path.style.strokeDasharray = `${len.toFixed(2)}`;
          path.style.strokeDashoffset = `${len.toFixed(2)}`;
        } catch {
          path.style.strokeDasharray = '1';
          path.style.strokeDashoffset = '1';
        }
      });

      // Frame 0 initial state: #07080A stage + hidden shutters + 00 counter
      gsap.set(root, { opacity: 1 });
      gsap.set(heroPreview, { opacity: 0 });
      gsap.set(heroImg, { scale: 1.1, force3D: true });
      gsap.set(stageBg, { opacity: 1 });
      gsap.set(crossH, { scaleX: 0, transformOrigin: 'center center', force3D: true });
      gsap.set(crossV, { scaleY: 0, transformOrigin: 'center center', force3D: true });
      gsap.set(mapWrap, { scale: 1, opacity: 1, force3D: true });
      strips.forEach((el, idx) => {
        gsap.set(el, { yPercent: idx % 2 === 0 ? 100 : -100, force3D: true });
      });
      gsap.set(stripImgs, { scale: 1.15, force3D: true });
      gsap.set(centerScrim, { opacity: 0 });
      gsap.set(wordmark, { yPercent: 105, opacity: 0, letterSpacing: '0.18em', force3D: true });
      gsap.set(telemetryBar, { y: 10, opacity: 0, force3D: true });
      if (countRef.current) countRef.current.textContent = '00';

      const startChoreography = () => {
        if (cancelledRef.current || exitedRef.current || !rootRef.current) return;

        ctx.add(() => {
          const counterState = { val: 0 };
          const tl = gsap.timeline({ onComplete: finishIntro });
          tlRef.current = tl;

          /* =================================================================
             BEAT 1 — LIVE BANGLADESH SILHOUETTE DRAW (0.00s -> 0.95s)
             ================================================================= */
          tl.to(
            crossH,
            {
              scaleX: 1,
              duration: 0.65,
              ease: 'power3.out',
              force3D: true,
            },
            0
          );

          tl.to(
            crossV,
            {
              scaleY: 1,
              duration: 0.65,
              ease: 'power3.out',
              force3D: true,
            },
            0
          );

          if (outlinePaths.length > 0) {
            tl.to(
              outlinePaths,
              {
                strokeDashoffset: 0,
                duration: 0.85,
                stagger: 0.02,
                ease: 'power3.inOut',
              },
              0
            );
          }

          tl.to(
            telemetryBar,
            {
              y: 0,
              opacity: 1,
              duration: 0.45,
              ease: 'power3.out',
              force3D: true,
            },
            0.05
          );

          tl.to(
            counterState,
            {
              val: 100,
              duration: 1.75,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (countRef.current) {
                  countRef.current.textContent = String(Math.round(counterState.val)).padStart(2, '0');
                }
              },
            },
            0.05
          );

          /* =================================================================
             BEAT 2 — 5-COLUMN OPPOSING VERTICAL FILM-GATE (0.85s -> 1.95s)
             ================================================================= */
          tl.to(
            [mapWrap, crossH, crossV],
            {
              scale: 1.18,
              opacity: 0,
              duration: 0.35,
              ease: 'power2.in',
              force3D: true,
            },
            0.85
          );

          if (strips.length > 0) {
            tl.to(
              strips,
              {
                yPercent: 0,
                duration: 0.75,
                stagger: 0.055,
                ease: 'power4.out',
                force3D: true,
              },
              0.88
            );
          }

          if (stripImgs.length > 0) {
            tl.to(
              stripImgs,
              {
                scale: 1.04,
                duration: 1.05,
                stagger: 0.04,
                ease: 'power2.out',
                force3D: true,
              },
              0.88
            );
          }

          tl.to(
            centerScrim,
            {
              opacity: 1,
              duration: 0.45,
              ease: 'power2.out',
            },
            1.1
          );

          tl.to(
            wordmark,
            {
              yPercent: 0,
              opacity: 1,
              letterSpacing: '0.08em',
              duration: 0.72,
              ease: 'expo.out',
              force3D: true,
            },
            1.12
          );

          // Activate Hero-matched layer cleanly behind covered shutters before Beat 3 peel
          tl.set(heroPreview, { opacity: 1 }, 1.78);
          tl.set(stageBg, { opacity: 0 }, 1.78);

          /* =================================================================
             BEAT 3 — MECHANICAL SHUTTER PEEL INTO EXACT HERO (1.85s -> 2.94s)
             ================================================================= */
          tl.to(
            wordmark,
            {
              yPercent: -105,
              opacity: 0,
              duration: 0.32,
              ease: 'power3.in',
              force3D: true,
            },
            1.85
          );

          tl.to(
            centerScrim,
            {
              opacity: 0,
              duration: 0.25,
              ease: 'power2.in',
            },
            1.85
          );

          tl.to(
            telemetryMeta,
            {
              y: 12,
              opacity: 0,
              duration: 0.28,
              ease: 'power2.in',
              force3D: true,
            },
            1.86
          );

          tl.to(
            skipBtn,
            {
              opacity: 0,
              duration: 0.2,
              ease: 'power2.out',
            },
            1.92
          );

          const peelStart = 1.88;
          const peelDuration = 0.78;
          const peelStagger = 0.055;
          const lastPeelEnd = peelStart + peelDuration + Math.max(0, strips.length - 1) * peelStagger; // ~2.88s desktop

          if (strips.length > 0) {
            tl.to(
              strips,
              {
                yPercent: -105,
                duration: peelDuration,
                stagger: peelStagger,
                ease: 'power4.inOut',
                force3D: true,
              },
              peelStart
            );
          }

          // Hero photo cushions gently to Page 1's exact `scale: 1.05`
          tl.to(
            heroImg,
            {
              scale: 1.05,
              duration: 0.88,
              ease: 'power3.out',
              force3D: true,
            },
            1.92
          );

          // Momentum handoff ("-=0.45") as middle shutters clear -> Navbar + Discover Bangladesh arrival
          tl.call(fireReveal, null, Math.max(2.15, lastPeelEnd - 0.48));

          // Zero-blink dissolve once shutters clear over matching live Hero canvas
          tl.to(
            root,
            {
              opacity: 0,
              duration: 0.18,
              ease: 'power1.out',
            },
            Math.max(2.6, lastPeelEnd - 0.1)
          );
        });
      };

      const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
      const decodeAll = Promise.all([
        fontsReady,
        decodeImage(heroUrl, true),
        ...stripSpots.map((item) => decodeImage(item.src, false)),
      ]);
      const timeoutGate = new Promise((resolve) => {
        decodeTimerId = window.setTimeout(resolve, 900);
      });

      Promise.race([decodeAll, timeoutGate]).then(() => {
        window.clearTimeout(decodeTimerId);
        if (cancelledRef.current || exitedRef.current) return;
        startRafId = window.requestAnimationFrame(startChoreography);
      });
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      window.clearTimeout(decodeTimerId);
      window.cancelAnimationFrame(startRafId);
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, heroUrl, stripSpots, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-variant={imageVariant}
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#07080A] select-none"
    >
      {/* LAYER 0 — Exact Page 1 Sajek Hero Preview (`inset-0 md:-inset-4`) uncovered cleanly by Beat 3 peel */}
      <div
        data-shutter-hero-preview
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#0A0A0B]"
      >
        <div className="pointer-events-none absolute inset-0 md:-inset-4">
          <img
            data-shutter-hero-img
            src={heroUrl}
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover object-center"
          />

          {/* Obsidian Vignettes matched 1:1 with Page 1 Hero */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(10, 10, 11, 0.58) 0%, rgba(10, 10, 11, 0.18) 38%, rgba(10, 10, 11, 0.34) 70%, rgba(10, 10, 11, 0.88) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0) 35%, rgba(10, 10, 11, 0.62) 100%)',
            }}
          />
        </div>
      </div>

      {/* LAYER 1 — Beat 1 Stage (`#07080A`): Architectural Crosshairs + Real Bangladesh GeoJSON Contour */}
      <div
        data-shutter-stage-bg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#07080A]"
      >
        <div data-shutter-cross-h className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
        <div data-shutter-cross-v className="absolute inset-y-0 left-1/2 w-px bg-white/10" />

        <div data-shutter-map-wrap className="relative flex items-center justify-center px-6">
          <svg
            data-shutter-outline-svg
            viewBox="0 0 280 360"
            fill="none"
            className="h-[46vh] max-h-[380px] min-h-[240px] w-auto"
          >
            {BANGLADESH_SVG_PATHS.map((item) => (
              <path
                key={item.id}
                data-atlas-outline-path
                d={item.d}
                fill="none"
                stroke="#F5F5F4"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.9"
              />
            ))}
          </svg>
        </div>
      </div>

      {/* LAYER 2 — Beat 2 & 3 Opposing Vertical Cinema Shutter Grid (5 desktop / 3 mobile) */}
      <div
        data-shutter-grid
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 grid h-full w-full ${
          isMobileViewport ? 'grid-cols-3' : 'grid-cols-5'
        }`}
      >
        {stripSpots.map((item, idx) => (
          <div
            key={item.id}
            data-shutter-strip={idx}
            className="relative h-full w-full overflow-hidden border-r border-black/40 bg-[#07080A] last:border-r-0"
          >
            <img
              data-shutter-strip-img={idx}
              src={item.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(7, 8, 10, 0.34) 0%, rgba(7, 8, 10, 0.14) 50%, rgba(7, 8, 10, 0.45) 100%)',
              }}
            />
          </div>
        ))}
      </div>

      {/* LAYER 3 — Centered Tracked BANGLADESH Over the 5 Cinema Strips */}
      <div
        data-shutter-title-layer
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
      >
        <div
          data-shutter-center-scrim
          className="pointer-events-none absolute inset-x-0 top-1/2 h-44 -translate-y-1/2 bg-gradient-to-b from-transparent via-[#07080A]/65 to-transparent sm:h-56"
        />

        <div className="relative overflow-hidden px-4 pt-[0.06em] pb-[0.16em] -mb-[0.16em]">
          <span
            data-shutter-wordmark
            className="inline-block font-display leading-[1.12] font-bold text-white uppercase"
            style={{ fontSize: 'clamp(1.75rem, 6.4vw, 6.8rem)', letterSpacing: '0.18em' }}
          >
            BANGLADESH
          </span>
        </div>
      </div>

      {/* LAYER 4 — Bottom Editorial Telemetry + Quiet Skip Trigger */}
      <div
        data-shutter-telemetry
        className="pointer-events-none fixed inset-x-5 bottom-5 z-40 flex items-center justify-between gap-4 border-t border-white/10 pt-3.5 sm:inset-x-10 sm:bottom-7"
      >
        <div
          data-shutter-telemetry-meta
          aria-hidden="true"
          className="flex items-center gap-2.5 text-stone-300"
        >
          <span
            className="pb-0.5 text-xs leading-[1.3] font-medium text-white/90 sm:text-sm"
            style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            বাংলাদেশ
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
            VISUAL ATLAS
          </span>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <span
            ref={countRef}
            data-shutter-counter
            aria-hidden="true"
            className="min-w-[2.4ch] text-right font-mono text-[11px] font-medium tracking-[0.18em] text-stone-200 tabular-nums sm:text-xs"
          >
            00
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-white/20" />
          <button
            type="button"
            data-intro-skip
            onClick={handleSkip}
            className="pointer-events-auto rounded-md px-2 py-1 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-45 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:text-[11px]"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
