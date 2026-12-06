import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

// 3 curated frames (Hills -> Sea -> Forest) unveiled before locking the exact Hero photograph
const STRIP_SPOT_IDS = ['nafakhum-waterfall', 'coxs-bazar', 'sundarbans'];
const HERO_SPOT_ID = 'sajek-valley';

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function getFrameGeometry(vw, vh) {
  const isMobile = vw < 768;
  let frameW = isMobile ? Math.min(vw * 0.78, 320) : Math.min(vw * 0.48, 620);
  let frameH = isMobile ? frameW * (5 / 4) : frameW * (10 / 16);

  if (frameH > vh * 0.56) {
    frameH = vh * 0.56;
    frameW = isMobile ? frameH * (4 / 5) : frameH * (16 / 10);
  }

  const hPct = Math.max(4, Math.min(44, (((vw - frameW) * 0.5) / Math.max(1, vw)) * 100));
  const vPct = Math.max(8, Math.min(42, (((vh - frameH) * 0.5) / Math.max(1, vh)) * 100));

  return { hPct, vPct };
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
 * Architectural Aperture Opening Sequence (`z-[95]`, ~2.4s):
 * - Pre-decode Gate: Awaits `document.fonts.ready` + `img.decode()` (max 900ms) for zero-stutter first paint.
 * - Act 1 (0.00s -> 1.25s): Weighted vertical mask opens a single centered frame while gliding Hills -> Sea -> Forest
 *   with vertical masked wipes + subtle inner scale, synchronized to a hairline rule & tabular percentage.
 * - Act 2 (1.25s -> 1.45s): Locks seamlessly onto Page 1's exact Sajek Valley Hero frame and exhales footer chrome.
 * - Act 3 (1.45s -> 2.40s): Expands symmetrically edge-to-edge (`power4.inOut` via numeric proxy `clip-path`) with lens
 *   counter-zoom (`1.10 -> 1.05`), handing momentum to `Navbar` & Hero headline reveal before zero-blink dissolve.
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

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  const { stripSpots, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 768;
    const variant = isSmall ? 'card' : 'full';

    const strip = STRIP_SPOT_IDS.map((id) => {
      const spot = byId[id];
      if (!spot) return null;
      return {
        id: spot.id,
        name: spot.name,
        src: getImageSrc(spot.images?.cover ?? '', variant),
      };
    }).filter(Boolean);

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    return { stripSpots: strip, heroUrl: resolvedHero, imageVariant: variant };
  }, []);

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

  // Hard 4.5s safety fuse guarantees scroll unlock even on backgrounded tabs or stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 4500);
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

  // Pre-decode Gate + Single Continuous Architectural Aperture Sequence (~2.4s)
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
      const backdrop = root.querySelector('[data-intro-backdrop]');
      const topRule = root.querySelector('[data-intro-top-rule]');
      const aperture = root.querySelector('[data-intro-aperture]');
      const stripStage = root.querySelector('[data-intro-strip-stage]');
      const stripFrames = Array.from(root.querySelectorAll('[data-intro-strip-frame]'));
      const stripImgs = Array.from(root.querySelectorAll('[data-intro-strip-img]'));
      const heroLayer = root.querySelector('[data-intro-hero-layer]');
      const heroImg = root.querySelector('[data-intro-hero-img]');
      const heroVignette = root.querySelector('[data-intro-hero-vignette]');
      const footer = root.querySelector('[data-intro-footer]');
      const progressRule = root.querySelector('[data-intro-progress]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const vw = window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const { hPct, vPct } = getFrameGeometry(vw, vh);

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

      // Promote strictly the animated layers before GPU composition begins
      promote(aperture, 'clip-path, opacity');
      promote(heroLayer, 'clip-path');
      promote(heroImg, 'transform');
      promote(stripFrames[1], 'clip-path');
      promote(stripFrames[2], 'clip-path');
      stripImgs.forEach((img) => promote(img, 'transform'));
      promote(progressRule, 'transform');
      promote(footer, 'transform, opacity');

      // Numeric proxies prevent Chromium CSS inset() shorthand collapsing from breaking 4-edge symmetry
      const apertureClip = {
        top: 100 - vPct,
        right: hPct,
        bottom: vPct,
        left: hPct,
        radius: 2,
      };
      const applyApertureClip = () => {
        if (!aperture) return;
        aperture.style.clipPath = `inset(${apertureClip.top.toFixed(3)}% ${apertureClip.right.toFixed(3)}% ${apertureClip.bottom.toFixed(3)}% ${apertureClip.left.toFixed(3)}% round ${apertureClip.radius.toFixed(2)}px)`;
      };

      const frame1Clip = { top: 100 };
      const applyFrame1Clip = () => {
        if (stripFrames[1]) stripFrames[1].style.clipPath = `inset(${frame1Clip.top.toFixed(3)}% 0% 0% 0%)`;
      };

      const frame2Clip = { top: 100 };
      const applyFrame2Clip = () => {
        if (stripFrames[2]) stripFrames[2].style.clipPath = `inset(${frame2Clip.top.toFixed(3)}% 0% 0% 0%)`;
      };

      const heroClip = { top: 100 - vPct };
      const applyHeroClip = () => {
        if (!heroLayer) return;
        heroLayer.style.clipPath = `inset(${heroClip.top.toFixed(3)}% 0% ${vPct.toFixed(3)}% 0%)`;
      };

      // Frame 0 initial paint: pure #09090B stage + closed aperture + 00%
      gsap.set(root, { opacity: 1 });
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(topRule, { scaleX: 0, opacity: 1, force3D: true });
      gsap.set(aperture, { opacity: 1 });
      applyApertureClip();
      gsap.set(stripStage, {
        top: `${vPct.toFixed(3)}%`,
        bottom: `${vPct.toFixed(3)}%`,
        left: `${hPct.toFixed(3)}%`,
        right: `${hPct.toFixed(3)}%`,
        opacity: 1,
        visibility: 'visible',
      });
      if (stripFrames[0]) stripFrames[0].style.clipPath = 'inset(0% 0% 0% 0%)';
      applyFrame1Clip();
      applyFrame2Clip();
      gsap.set(stripImgs, { scale: 1.08, force3D: true });
      applyHeroClip();
      gsap.set(heroImg, { scale: 1.1, force3D: true });
      gsap.set(heroVignette, { opacity: 0.35 });
      gsap.set(footer, { opacity: 0, y: 8, force3D: true });
      gsap.set(progressRule, { scaleX: 0, force3D: true });
      if (countRef.current) countRef.current.textContent = '00%';

      const startChoreography = () => {
        if (cancelledRef.current || exitedRef.current || !rootRef.current) return;

        ctx.add(() => {
          const counterState = { val: 0 };
          const tl = gsap.timeline({ onComplete: finishIntro });
          tlRef.current = tl;

          /* =================================================================
             ACT 1 — WEIGHTED CURTAIN & EDITORIAL FILM STRIP (0.00s -> 1.25s)
             ================================================================= */
          tl.to(
            topRule,
            {
              scaleX: 1,
              duration: 0.55,
              ease: 'power3.out',
              force3D: true,
            },
            0
          );

          tl.to(
            footer,
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              ease: 'power3.out',
              force3D: true,
            },
            0
          );

          tl.to(
            apertureClip,
            {
              top: vPct,
              duration: 0.75,
              ease: 'power4.out',
              onUpdate: applyApertureClip,
            },
            0
          );

          if (stripImgs[0]) {
            tl.to(
              stripImgs[0],
              {
                scale: 1.02,
                duration: 0.85,
                ease: 'power2.out',
                force3D: true,
              },
              0
            );
          }

          // Continuous hairline progress & tabular-nums percentage
          tl.to(
            progressRule,
            {
              scaleX: 1,
              duration: 1.25,
              ease: 'power2.inOut',
              force3D: true,
            },
            0
          );

          tl.to(
            counterState,
            {
              val: 100,
              duration: 1.25,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (countRef.current) {
                  countRef.current.textContent = `${String(Math.round(counterState.val)).padStart(2, '0')}%`;
                }
              },
            },
            0
          );

          // Frame 2 (Sea) vertical mask wipe + subtle inner glide
          if (stripFrames[1]) {
            tl.to(
              frame1Clip,
              {
                top: 0,
                duration: 0.46,
                ease: 'power3.inOut',
                onUpdate: applyFrame1Clip,
              },
              0.48
            );
          }
          if (stripImgs[1]) {
            tl.to(
              stripImgs[1],
              {
                scale: 1.02,
                duration: 0.54,
                ease: 'power2.out',
                force3D: true,
              },
              0.48
            );
          }

          // Frame 3 (Forest) vertical mask wipe + subtle inner glide
          if (stripFrames[2]) {
            tl.to(
              frame2Clip,
              {
                top: 0,
                duration: 0.43,
                ease: 'power3.inOut',
                onUpdate: applyFrame2Clip,
              },
              0.82
            );
          }
          if (stripImgs[2]) {
            tl.to(
              stripImgs[2],
              {
                scale: 1.02,
                duration: 0.5,
                ease: 'power2.out',
                force3D: true,
              },
              0.82
            );
          }

          /* =================================================================
             ACT 2 — HERO FRAME LOCK & CHROME EXHALE (1.12s -> 1.45s)
             ================================================================= */
          tl.to(
            heroClip,
            {
              top: vPct,
              duration: 0.33,
              ease: 'power3.out',
              onUpdate: applyHeroClip,
            },
            1.12
          );

          tl.to(
            [footer, topRule],
            {
              opacity: 0,
              y: 10,
              duration: 0.3,
              ease: 'power2.in',
              force3D: true,
            },
            1.25
          );

          tl.to(
            skipBtn,
            {
              opacity: 0,
              duration: 0.2,
              ease: 'power2.out',
            },
            1.35
          );

          /* =================================================================
             ACT 3 — BUTTERY SEAMLESS MORPH INTO HERO (1.45s -> 2.42s)
             ================================================================= */
          const morphStart = 1.45;
          const morphDuration = 0.95;
          const morphEnd = morphStart + morphDuration; // 2.40s

          // Single compositor clip-path during expansion (strip stage hidden cleanly underneath)
          tl.call(
            () => {
              if (stripStage) {
                stripStage.style.opacity = '0';
                stripStage.style.visibility = 'hidden';
              }
              if (heroLayer) {
                heroLayer.style.clipPath = 'none';
                heroLayer.style.willChange = 'auto';
              }
            },
            null,
            morphStart
          );

          tl.to(
            apertureClip,
            {
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              radius: 0,
              duration: morphDuration,
              ease: 'power4.inOut',
              onUpdate: applyApertureClip,
            },
            morphStart
          );

          tl.to(
            heroImg,
            {
              scale: 1.05,
              duration: morphDuration,
              ease: 'power4.inOut',
              force3D: true,
            },
            morphStart
          );

          tl.to(
            heroVignette,
            {
              opacity: 1,
              duration: 0.68,
              ease: 'power2.out',
            },
            morphStart + 0.08
          );

          // Momentum handoff ("-=0.45") overlapping expansion tail velocity into Navbar & Headline
          const overlapAt = morphEnd - 0.45; // 1.95s
          tl.call(fireReveal, null, overlapAt);
          tl.to(backdrop, { opacity: 0, duration: 0.25, ease: 'power2.out' }, overlapAt);

          // Zero-blink cross-dissolve once pixel alignment & scale (1.05) match Hero underneath
          tl.to(
            root,
            {
              opacity: 0,
              duration: 0.2,
              ease: 'power1.out',
            },
            2.22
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
      className="fixed inset-0 z-[95] overflow-hidden select-none"
    >
      {/* Pure obsidian stage matching Hero opening tone */}
      <div
        data-intro-backdrop
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[#09090B]"
      />

      {/* Subtle architectural top framing hairline */}
      <div
        data-intro-top-rule
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-5 top-6 z-30 h-px origin-left bg-white/[0.08] sm:inset-x-10 sm:top-8"
      />

      {/* Single weighted architectural aperture: film strip -> exact Sajek Hero frame */}
      <div
        data-intro-aperture
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden bg-[#09090B]"
      >
        {/* Curated 3-frame Editorial Film Strip (Hills -> Sea -> Forest) */}
        <div
          data-intro-strip-stage
          className="pointer-events-none absolute overflow-hidden bg-[#09090B]"
        >
          {stripSpots.map((item, idx) => (
            <div
              key={item.id}
              data-intro-strip-frame={idx}
              className="absolute inset-0 overflow-hidden"
            >
              <img
                data-intro-strip-img={idx}
                src={item.src}
                alt=""
                loading="eager"
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover object-center"
              />
            </div>
          ))}
        </div>

        {/* Shared-element Sajek Valley Hero Lock matching Page 1 (`inset-0 md:-inset-4` & `scale-105`) 1:1 */}
        <div
          data-intro-hero-layer
          className="pointer-events-none absolute inset-0 z-30 overflow-hidden bg-[#09090B]"
        >
          <div className="pointer-events-none absolute inset-0 md:-inset-4">
            <img
              data-intro-hero-img
              src={heroUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />

            {/* Obsidian Vignettes matched 1:1 with Page 1 Hero */}
            <div data-intro-hero-vignette className="pointer-events-none absolute inset-0">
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
        </div>
      </div>

      {/* Restrained typographic bottom bar + hairline progress + tabular percentage */}
      <div
        data-intro-footer
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-5 bottom-5 z-40 flex items-center gap-4 border-t border-white/[0.08] pt-3.5 sm:inset-x-10 sm:bottom-7 sm:gap-8 sm:pt-4"
      >
        <span className="shrink-0 font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
          DISCOVER BANGLADESH
        </span>

        <div className="relative h-px flex-1 overflow-hidden bg-white/15">
          <div
            data-intro-progress
            className="h-full w-full origin-left bg-white/90"
          />
        </div>

        <span
          ref={countRef}
          data-intro-counter
          className="min-w-[3.4ch] shrink-0 text-right font-mono text-[10px] font-medium tracking-[0.18em] text-stone-200 tabular-nums sm:text-[11px]"
        >
          00%
        </span>
      </div>

      {/* Quiet corner Skip trigger */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed top-8 right-5 z-50 rounded-md px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-40 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:top-10 sm:right-10 sm:text-[11px]"
      >
        Skip
      </button>
    </div>
  );
}
