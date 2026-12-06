import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

// Curated living landscape sequence gliding inside the letterforms before locking onto Page 1 Hero
const PRELUDE_SPOT_IDS = ['nafakhum-waterfall', 'coxs-bazar'];
const HERO_SPOT_ID = 'sajek-valley';
const PORTAL_LETTERS = [...'BANGLADESH'];

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function measureLetterLStem(wordmarkEl) {
  const style = window.getComputedStyle(wordmarkEl);
  const fontSize = parseFloat(style.fontSize) || 64;
  const fontWeight = style.fontWeight || '900';
  const fontFamily = style.fontFamily || '"Inter Tight", sans-serif';
  const fallback = { centerOffsetX: fontSize * 0.145, halfWidthX: fontSize * 0.095 };

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;

    const REF_SIZE = 160;
    const DRAW_X = 24;
    const BASELINE_Y = 192;

    ctx.clearRect(0, 0, 240, 240);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${fontWeight} ${REF_SIZE}px ${fontFamily}`;
    ctx.fillText('L', DRAW_X, BASELINE_Y);

    const { data, width, height } = ctx.getImageData(0, 0, 240, 240);

    // Find vertical ink bounds of 'L'
    let topY = height;
    let botY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] >= 240) {
          if (y < topY) topY = y;
          if (y > botY) botY = y;
          break;
        }
      }
    }
    if (botY <= topY) return fallback;

    // Sample strictly across the vertical stem at 42% down from cap top (well above bottom foot)
    const scanY = Math.round(topY + (botY - topY) * 0.42);
    let minX = width;
    let maxX = -1;
    for (let x = 0; x < width; x++) {
      if (data[(scanY * width + x) * 4 + 3] >= 240) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (maxX <= minX) return fallback;

    const scaleToCss = fontSize / REF_SIZE;
    const centerOffsetX = ((minX + maxX) * 0.5 - DRAW_X) * scaleToCss;
    const halfWidthX = (maxX - minX) * 0.5 * scaleToCss;
    if (halfWidthX < 2) return fallback;
    return { centerOffsetX, halfWidthX };
  } catch {
    return fallback;
  }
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
 * Living Typography Fly-Through Portal (`z-[95]`, ~2.6s):
 * - Pre-decode Gate: Awaits `document.fonts.ready` + `img.decode()` (capped at 900ms) for zero frame drops.
 * - Beat 1 (0.00s -> 1.15s): Horizontal slit reveal unveils monumental `BANGLADESH` over `mix-blend-mode: multiply`,
 *   allowing misty hills & sunlit coast to glide vividly inside the letterforms while `বাংলাদেশ` + coordinates enter.
 * - Beat 2 (1.15s -> 1.45s): Cross-locks onto Page 1's exact Sajek Valley Hero canvas and softly exhales editorial overlays.
 * - Beat 3 (1.45s -> 2.60s): Measures exact stem of center letter `L` and drives camera straight through (`scale: 1 -> targetScale`,
 *   `expo.inOut`), handing momentum to Navbar & Hero headline before pixel-locked cross-dissolve.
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
  const stemCharRef = useRef(null);
  const tlRef = useRef(null);
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  const { preludePhotos, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 768;
    const variant = isSmall ? 'card' : 'full';

    const prelude = PRELUDE_SPOT_IDS.map((id) => {
      const spot = byId[id];
      if (!spot) return null;
      return {
        id: spot.id,
        src: getImageSrc(spot.images?.cover ?? '', variant),
      };
    }).filter(Boolean);

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    return { preludePhotos: prelude, heroUrl: resolvedHero, imageVariant: variant };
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

  // Hard 4.7s safety fuse guarantees scroll unlock on stalled networks or backgrounded tabs
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 4700);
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

  // Pre-decode Gate + 3-Beat Living Typography Fly-Through Portal (~2.62s)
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
      const photoStage = root.querySelector('[data-portal-photo-stage]');
      const photo0 = root.querySelector('[data-portal-photo="0"]');
      const photo1 = root.querySelector('[data-portal-photo="1"]');
      const photo2 = root.querySelector('[data-portal-photo="2"]');
      const heroVignette = root.querySelector('[data-portal-hero-vignette]');
      const mask = root.querySelector('[data-portal-mask]');
      const wordmarkClip = root.querySelector('[data-portal-wordmark-clip]');
      const wordmark = root.querySelector('[data-portal-wordmark]');
      const overlay = root.querySelector('[data-portal-overlay]');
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

      // Promote strictly the animated compositor layers before motion starts
      promote(root, 'opacity');
      promote(photoStage, 'transform');
      promote(photo1, 'opacity');
      promote(photo2, 'opacity');
      promote(mask, 'transform, opacity');
      promote(wordmarkClip, 'clip-path');
      promote(overlay, 'transform, opacity');

      // Numeric proxy for Beat 1 slit aperture prevents CSS inset() shorthand collapsing
      const slitClip = { v: 50 };
      const applySlitClip = () => {
        if (!wordmarkClip) return;
        const pct = slitClip.v.toFixed(3);
        wordmarkClip.style.clipPath = `inset(${pct}% 0% ${pct}% 0%)`;
      };

      // Frame 0 initial paint: pitch-black mask + closed horizontal slit + subtle skip button
      gsap.set(root, { opacity: 1 });
      gsap.set(photoStage, { scale: 1.16, force3D: true });
      gsap.set(photo0, { opacity: 1 });
      gsap.set(photo1, { opacity: 0 });
      gsap.set(photo2, { opacity: 0 });
      gsap.set(heroVignette, { opacity: 0.22 });
      gsap.set(mask, { scale: 1, opacity: 1, force3D: true });
      applySlitClip();
      gsap.set(overlay, { y: 12, opacity: 0, force3D: true });

      const startChoreography = () => {
        if (cancelledRef.current || exitedRef.current || !rootRef.current) return;

        ctx.add(() => {
          const vw = window.innerWidth || 1440;
          const vh = window.innerHeight || 900;

          // Measure center letter `L` vertical stem at final resting letter-spacing (`-0.02em`)
          let originX = vw * 0.5;
          let originY = vh * 0.5;
          let targetScale = 64;

          if (stemCharRef.current && mask && wordmark) {
            const stemRect = stemCharRef.current.getBoundingClientRect();
            const maskRect = mask.getBoundingClientRect();
            const { centerOffsetX, halfWidthX } = measureLetterLStem(wordmark);

            originX = stemRect.left - maskRect.left + centerOffsetX;
            originY = stemRect.top - maskRect.top + stemRect.height * 0.5;

            const maxDx = Math.max(originX, vw - originX);
            const maxDy = Math.max(originY, vh - originY);
            const safeHalfX = Math.max(3, halfWidthX * 0.85);
            const safeHalfY = Math.max(10, stemRect.height * 0.28);
            targetScale = Math.max(
              64,
              Math.min(140, Math.ceil(Math.max(maxDx / safeHalfX, maxDy / safeHalfY) * 1.45))
            );
          }

          gsap.set(mask, {
            transformOrigin: `${originX.toFixed(2)}px ${originY.toFixed(2)}px`,
            scale: 1,
            opacity: 1,
            force3D: true,
          });
          gsap.set(wordmark, { letterSpacing: '-0.06em' });

          const tl = gsap.timeline({ onComplete: finishIntro });
          tlRef.current = tl;

          /* =================================================================
             CONTINUOUS LIVING LENS DRIFT (0.00s -> 2.45s, settles at scale 1.05)
             ================================================================= */
          tl.to(
            photoStage,
            {
              scale: 1.05,
              duration: 2.45,
              ease: 'power2.out',
              force3D: true,
            },
            0
          );

          /* =================================================================
             BEAT 1 — SLIT REVEAL & LIVING LETTERS (0.00s -> 1.15s)
             ================================================================= */
          tl.to(
            slitClip,
            {
              v: 0,
              duration: 0.75,
              ease: 'power4.out',
              onUpdate: applySlitClip,
            },
            0
          );

          tl.call(
            () => {
              if (wordmarkClip) {
                wordmarkClip.style.clipPath = 'none';
                wordmarkClip.style.willChange = 'auto';
              }
            },
            null,
            0.78
          );

          tl.to(
            wordmark,
            {
              letterSpacing: '-0.02em',
              duration: 1.05,
              ease: 'power3.out',
            },
            0
          );

          tl.to(
            overlay,
            {
              y: 0,
              opacity: 0.85,
              duration: 0.65,
              ease: 'power3.out',
              force3D: true,
            },
            0.16
          );

          // Cross-glide misty hills -> sunlit sea inside the giant letters
          if (photo1) {
            tl.to(
              photo1,
              {
                opacity: 1,
                duration: 0.48,
                ease: 'power2.inOut',
              },
              0.42
            );
          }

          /* =================================================================
             BEAT 2 — HERO LOCK & EXHALE (0.88s -> 1.45s)
             ================================================================= */
          if (photo2) {
            tl.to(
              photo2,
              {
                opacity: 1,
                duration: 0.44,
                ease: 'power2.inOut',
              },
              0.88
            );
          }

          tl.to(
            overlay,
            {
              y: -10,
              opacity: 0,
              duration: 0.3,
              ease: 'power2.in',
              force3D: true,
            },
            1.15
          );

          tl.to(
            skipBtn,
            {
              opacity: 0,
              duration: 0.22,
              ease: 'power2.out',
            },
            1.25
          );

          /* =================================================================
             BEAT 3 — DIVE-THROUGH PORTAL & MOMENTUM HANDOFF (1.45s -> 2.62s)
             ================================================================= */
          const diveStart = 1.45;
          const diveDuration = 1.15;
          const diveEnd = diveStart + diveDuration; // 2.60s

          tl.to(
            mask,
            {
              scale: targetScale,
              duration: diveDuration,
              ease: 'expo.inOut',
              force3D: true,
            },
            diveStart
          );

          tl.to(
            heroVignette,
            {
              opacity: 1,
              duration: 0.72,
              ease: 'power2.out',
            },
            diveStart
          );

          // Momentum handoff ("-=0.45") as white letterforms rush past viewport edges
          tl.call(fireReveal, null, diveEnd - 0.45); // 2.15s

          // Fade multiply mask smoothly once solid white stem fills 100% of screen
          tl.to(
            mask,
            {
              opacity: 0,
              duration: 0.18,
              ease: 'power2.out',
            },
            2.28
          );

          // Final zero-blink cross-dissolve onto matching Page 1 Hero canvas underneath
          tl.to(
            root,
            {
              opacity: 0,
              duration: 0.2,
              ease: 'power1.out',
            },
            2.42
          );
        });
      };

      const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
      const decodeAll = Promise.all([
        fontsReady,
        decodeImage(heroUrl, true),
        ...preludePhotos.map((item) => decodeImage(item.src, false)),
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
  }, [visible, heroUrl, preludePhotos, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-variant={imageVariant}
      role="presentation"
      className="fixed inset-0 z-[95] isolate overflow-hidden bg-black select-none"
    >
      {/* LAYER A — Living photographic backdrop matching Page 1 Hero (`inset-0 md:-inset-4` & `scale: 1.05` final) */}
      <div
        data-portal-backdrop
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-[#0A0A0B]"
      >
        <div
          data-portal-photo-stage
          className="pointer-events-none absolute inset-0 md:-inset-4"
        >
          {preludePhotos.map((item, idx) => (
            <img
              key={item.id}
              data-portal-photo={idx}
              src={item.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className={`absolute inset-0 h-full w-full object-cover object-center ${idx === 0 ? 'z-0' : 'z-10'}`}
            />
          ))}

          <img
            data-portal-photo={2}
            src={heroUrl}
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="async"
            draggable={false}
            className="absolute inset-0 z-20 h-full w-full object-cover object-center"
          />

          {/* Obsidian Vignettes matched 1:1 with Page 1 Hero */}
          <div data-portal-hero-vignette className="pointer-events-none absolute inset-0 z-30">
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

      {/* LAYER B — Pitch-Black Cutout Mask (`mix-blend-multiply`): white glyphs expose Layer A cleanly */}
      <div
        data-portal-mask
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black mix-blend-multiply"
      >
        <div data-portal-wordmark-clip className="overflow-hidden px-2 py-2 sm:px-6">
          <div
            data-portal-wordmark
            className="flex items-center justify-center font-display leading-none font-black whitespace-nowrap text-white uppercase select-none"
            style={{
              fontSize: 'clamp(2.55rem, 12.8vw, 14rem)',
              letterSpacing: '-0.02em',
            }}
          >
            {PORTAL_LETTERS.map((ch, idx) => (
              <span
                key={`${ch}-${idx}`}
                data-portal-char={ch}
                ref={idx === 4 ? stemCharRef : undefined}
                className="inline-block"
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* LAYER C — Delicate Editorial Subtitle & Coordinates */}
      <div
        data-portal-overlay
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-1/2 z-30 mt-[clamp(2.8rem,9.2vw,9rem)] flex flex-col items-center text-center"
      >
        <span
          className="pb-1 text-lg leading-[1.3] font-medium tracking-[0.04em] text-white/90 sm:text-2xl"
          style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
        >
          বাংলাদেশ
        </span>
        <span className="my-2 block h-px w-10 bg-white/30 sm:my-2.5 sm:w-14" />
        <span className="font-mono text-[10px] font-medium tracking-[0.24em] text-stone-300/90 uppercase tabular-nums sm:text-[11px]">
          23.6850° N · 90.3563° E
        </span>
      </div>

      {/* Quiet Bottom-Right Skip Action */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-6 bottom-6 z-40 rounded-md px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-40 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 sm:bottom-8 sm:text-[11px]"
      >
        Skip
      </button>
    </div>
  );
}
