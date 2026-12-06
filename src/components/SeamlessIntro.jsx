import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

const HERO_SPOT_ID = 'sajek-valley';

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
 * Split-Horizon IMAX Gate Intro (`z-[95]`, ~2.35s):
 * - Pre-decode Guard: Awaits `document.fonts.ready` + Hero `img.decode()` (capped at 900ms) before timeline playback.
 * - Beat 1 (0.00s -> 0.85s): Dual #07080A shutters meet at center; 1px warm-ivory horizon hairline draws outward
 *   (`scaleX: 0 -> 1`, `power4.out`) as `বাংলাদেশ`, coordinates (`23.6850° N · 90.3563° E`), and `00 -> 100`
 *   counter rise/drop cleanly from the center seam.
 * - Beat 2 (0.85s -> 1.15s): Typography and counter tuck back behind the center seam, leaving the single hairline.
 * - Beat 3 (1.15s -> 2.35s): Shutters part top (`-102%`) and bottom (`+102%`) with `power4.inOut` over the live Hero,
 *   firing `db:intro-part` for synced hero scale settle (`1.14 -> 1.04`) and `db:intro-reveal` (`"-=0.55"`) for
 *   Navbar + Hero display typography entrance.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    window.__dbIntroParting = !shouldPlay;
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);
  const [readyToPlay, setReadyToPlay] = useState(false);

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const cancelledRef = useRef(false);
  const partFiredRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  const heroUrl = useMemo(() => {
    const heroSpot = spotsData.find((s) => s.id === HERO_SPOT_ID) ?? spotsData[0];
    const variant =
      typeof window !== 'undefined' && (window.innerWidth || 1440) < 768 ? 'card' : 'full';
    return getImageSrc(resolveHeroUrl(heroSpot), variant);
  }, []);

  const firePart = useCallback(() => {
    if (partFiredRef.current) return;
    partFiredRef.current = true;
    window.__dbIntroParting = true;
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-part'));
    });
  }, []);

  const fireReveal = useCallback(() => {
    firePart();
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-reveal'));
    });
  }, [firePart]);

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

  // Hard 4.8s failsafe fuse guarantees scroll unlock on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 4800);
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
      duration: 0.24,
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

  // Step 1: Pre-Decode Guard (fonts + primary Hero image capped at 900ms)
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
      timeoutId = window.setTimeout(resolve, 700);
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

  // Set resting initial shutter/seam positions cleanly before playback starts
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const topShutter = root.querySelector('[data-intro-shutter-top]');
      const bottomShutter = root.querySelector('[data-intro-shutter-bottom]');
      const horizon = root.querySelector('[data-intro-horizon]');
      const bengali = root.querySelector('[data-intro-bengali]');
      const coords = root.querySelector('[data-intro-coords]');
      const counter = countRef.current;

      gsap.set(root, { opacity: 1 });
      gsap.set([topShutter, bottomShutter], { yPercent: 0, force3D: true });
      gsap.set(horizon, { scaleX: 0, opacity: 1, transformOrigin: '50% 50%', force3D: true });
      gsap.set([bengali, counter], { yPercent: 115, opacity: 0, force3D: true });
      gsap.set(coords, { yPercent: -115, opacity: 0, force3D: true });
      if (counter) counter.textContent = '00';
    }, rootRef);
    return () => ctx.revert();
  }, [visible]);

  // Step 2: Play 3-Beat Split-Horizon IMAX Gate Choreography
  useLayoutEffect(() => {
    if (!visible || !readyToPlay || !rootRef.current) return undefined;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    cancelledRef.current = false;
    exitedRef.current = false;
    partFiredRef.current = false;
    revealFiredRef.current = false;
    handoffFiredRef.current = false;
    window.__dbIntroState = 'playing';
    window.__dbIntroParting = false;
    window.__dbIntroRevealed = false;
    window.__dbIntroDone = false;

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const topShutter = root.querySelector('[data-intro-shutter-top]');
      const bottomShutter = root.querySelector('[data-intro-shutter-bottom]');
      const horizon = root.querySelector('[data-intro-horizon]');
      const bengali = root.querySelector('[data-intro-bengali]');
      const coords = root.querySelector('[data-intro-coords]');
      const skipBtn = root.querySelector('[data-intro-skip]');
      const counter = countRef.current;

      const promoted = [root, topShutter, bottomShutter, horizon, bengali, coords, counter].filter(Boolean);
      promoted.forEach((el) => {
        el.style.willChange = 'transform, opacity';
      });
      clearWillChangeRef.current = () => {
        promoted.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };

      const counterState = { val: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      /* BEAT 1 — Horizon Line Draw (0.00s -> 1.00s) */
      tl.to(
        horizon,
        {
          scaleX: 1,
          duration: 0.68,
          ease: 'power4.out',
          force3D: true,
        },
        0
      );

      tl.to(
        [bengali, counter],
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.44,
          ease: 'power3.out',
          stagger: 0.03,
          force3D: true,
        },
        0.08
      );

      tl.to(
        coords,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.44,
          ease: 'power3.out',
          force3D: true,
        },
        0.1
      );

      tl.to(
        counterState,
        {
          val: 100,
          duration: 0.92,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (counter) {
              counter.textContent = String(Math.round(counterState.val)).padStart(2, '0');
            }
          },
        },
        0.06
      );

      /* BEAT 2 — Breath & Tuck Back Behind Center Seam (1.00s -> 1.26s) */
      tl.to(
        [bengali, counter],
        {
          yPercent: 115,
          opacity: 0,
          duration: 0.26,
          ease: 'power3.in',
          force3D: true,
        },
        1.0
      );

      tl.to(
        coords,
        {
          yPercent: -115,
          opacity: 0,
          duration: 0.26,
          ease: 'power3.in',
          force3D: true,
        },
        1.0
      );

      tl.to(
        skipBtn,
        {
          opacity: 0,
          duration: 0.22,
          ease: 'power2.out',
        },
        1.14
      );

      /* BEAT 3 — Split-Horizon Parting Over Live Hero (1.26s -> 2.42s) */
      tl.call(firePart, null, 1.26);

      tl.to(
        horizon,
        {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.out',
        },
        1.26
      );

      tl.to(
        topShutter,
        {
          yPercent: -102,
          duration: 1.04,
          ease: 'power4.inOut',
          force3D: true,
        },
        1.26
      );

      tl.to(
        bottomShutter,
        {
          yPercent: 102,
          duration: 1.04,
          ease: 'power4.inOut',
          force3D: true,
        },
        1.26
      );

      // Overlap momentum handoff ("-=0.55" before shutters finish at 2.30s -> 1.75s)
      tl.call(fireReveal, null, 1.75);

      // Hold a crisp beat after shutters clear before unmounting
      tl.to(root, { opacity: 0, duration: 0.12, ease: 'power1.out' }, 2.3);
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, readyToPlay, firePart, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="split-horizon-imax"
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden select-none"
    >
      {/* Top & Bottom Obsidian IMAX Gate Shutters (0.2vh center overlap prevents subpixel seam blink) */}
      <div
        data-intro-shutter-top
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-[50.2vh] bg-[#07080A]"
      />
      <div
        data-intro-shutter-bottom
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[50.2vh] bg-[#07080A]"
      />

      {/* Center Horizon Seam Assembly */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-1/2 z-20 -translate-y-1/2 px-6 sm:px-14"
      >
        <div className="mx-auto max-w-[1600px]">
          {/* Masked Row Above Hairline Seam */}
          <div className="mb-2.5 flex items-end justify-between gap-4">
            <div className="overflow-hidden pb-1.5 -mb-1.5">
              <span
                data-intro-bengali
                className="block pb-0.5 text-base leading-[1.35] font-medium tracking-[0.04em] text-[#FAF9F6] sm:text-xl"
                style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
              >
                বাংলাদেশ
              </span>
            </div>

            <div className="overflow-hidden pb-1">
              <span
                ref={countRef}
                data-intro-counter
                className="block min-w-[3ch] text-right font-mono text-xs font-medium tracking-[0.2em] text-[#FAF9F6]/85 tabular-nums sm:text-sm"
              >
                00
              </span>
            </div>
          </div>

          {/* 1px Warm-Ivory Horizon Hairline */}
          <div data-intro-horizon className="h-px w-full origin-center bg-[#FAF9F6]/85" />

          {/* Masked Row Below Hairline Seam */}
          <div className="mt-2.5 flex items-center justify-between overflow-hidden pt-0.5">
            <span
              data-intro-coords
              className="block font-mono text-[10px] font-medium tracking-[0.22em] text-stone-400 uppercase tabular-nums sm:text-[11px]"
            >
              23.6850° N · 90.3563° E
            </span>
          </div>
        </div>
      </div>

      {/* Quiet Bottom-Right Skip Button */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-5 bottom-5 z-30 rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-40 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 sm:bottom-7 sm:text-[11px]"
      >
        Skip
      </button>
    </div>
  );
}
