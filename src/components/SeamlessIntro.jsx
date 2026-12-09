import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';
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
 * Silent Twin-Bar Architectural Curtain Intro (`z-[95]`, ~2.0s):
 * Inspired by evensix.com's unhurried geometric restraint:
 * - Preload Guard: Awaits `document.fonts.ready` + Hero `img.decode()` (max 750ms) before timeline launch.
 * - Beat 1 (0.00s -> 0.82s): Twin offset parallelogram slabs glide horizontally into alignment over pure #0A0A0B
 *   while `বাংলাদেশ` rises cleanly inside a generous baseline mask (zero counters or HUD clutter).
 * - Beat 2 (0.82s -> 1.12s): Quiet poise, then emblem and mark exhale cleanly (`y: -10, opacity: 0`).
 * - Beat 3 (1.12s -> 1.98s): Matte obsidian curtain lifts cleanly upward (`yPercent: -102`, `power4.inOut`),
 *   dispatching `db:intro-part` at `1.12s` and `db:intro-reveal` at `1.48s` (`"-=0.50"`) for Navbar + Hero wake.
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
  const [replayNonce, setReplayNonce] = useState(0);

  const rootRef = useRef(null);
  const tlRef = useRef(null);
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
    const onReplay = () => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      tlRef.current?.kill();
      tlRef.current = null;
      cancelledRef.current = false;
      exitedRef.current = false;
      partFiredRef.current = false;
      revealFiredRef.current = false;
      handoffFiredRef.current = false;

      window.__dbIntroState = 'playing';
      window.__dbIntroParting = false;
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

  // Hard 4.6s failsafe guarantees Lenis unlock on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 4600);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, replayNonce, finishIntro]);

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
      yPercent: -102,
      duration: 0.45,
      ease: 'power3.inOut',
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

  // Preload Guard: fonts + primary Hero photo (capped cleanly at 750ms)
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
      timeoutId = window.setTimeout(resolve, 750);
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

  // Initial resting geometry before playback starts
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const barTop = root.querySelector('[data-intro-bar-top]');
      const barBottom = root.querySelector('[data-intro-bar-bottom]');
      const bengali = root.querySelector('[data-intro-bengali]');

      gsap.set(root, { yPercent: 0, opacity: replayNonce > 0 ? 0 : 1, force3D: true });
      gsap.set(barTop, { x: -22, scaleX: 0.35, opacity: 0, transformOrigin: '100% 50%', force3D: true });
      gsap.set(barBottom, { x: 22, scaleX: 0.35, opacity: 0, transformOrigin: '0% 50%', force3D: true });
      gsap.set(bengali, { yPercent: 115, opacity: 0, force3D: true });
    }, rootRef);
    return () => ctx.revert();
  }, [visible, replayNonce]);

  // 3-Beat Weighted Choreography (~2.0s)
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
      const barTop = root.querySelector('[data-intro-bar-top]');
      const barBottom = root.querySelector('[data-intro-bar-bottom]');
      const emblemWrap = root.querySelector('[data-intro-emblem]');
      const bengali = root.querySelector('[data-intro-bengali]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const promoted = [root, barTop, barBottom, emblemWrap, bengali].filter(Boolean);
      promoted.forEach((el) => {
        el.style.willChange = 'transform, opacity';
      });
      clearWillChangeRef.current = () => {
        promoted.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };

      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      if (replayNonce > 0) {
        tl.to(root, { opacity: 1, duration: 0.16, ease: 'power2.out', force3D: true }, 0);
        // Silently jump scroll back to page top behind the matte black curtain once opaque
        tl.call(
          () => {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            ScrollTrigger.refresh();
          },
          null,
          0.18
        );
      }

      /* BEAT 1 — Architectural Twin-Bar Arrival & Bengali Mark (0.00s -> 0.82s) */
      tl.to(
        [barTop, barBottom],
        {
          x: 0,
          scaleX: 1,
          opacity: 1,
          duration: 0.72,
          stagger: 0.05,
          ease: 'power4.out',
          force3D: true,
        },
        replayNonce > 0 ? 0.12 : 0
      );

      tl.to(
        bengali,
        {
          yPercent: 0,
          opacity: 0.8,
          duration: 0.56,
          ease: 'power3.out',
          force3D: true,
        },
        replayNonce > 0 ? 0.24 : 0.14
      );

      /* BEAT 2 — Quiet Poise & Exhale (0.82s -> 1.12s) */
      tl.to(
        [emblemWrap, bengali],
        {
          y: -10,
          opacity: 0,
          duration: 0.28,
          ease: 'power3.in',
          force3D: true,
        },
        replayNonce > 0 ? 0.94 : 0.84
      );

      tl.to(skipBtn, { opacity: 0, duration: 0.22, ease: 'power2.out' }, replayNonce > 0 ? 0.98 : 0.88);

      /* BEAT 3 — Weighted Curtain Lift Over Live Hero (1.12s -> 1.98s) */
      const liftAt = replayNonce > 0 ? 1.22 : 1.12;
      tl.call(firePart, null, liftAt);

      tl.to(
        root,
        {
          yPercent: -102,
          duration: 0.86,
          ease: 'power4.inOut',
          force3D: true,
        },
        liftAt
      );

      // Overlap Hero manifesto & Navbar wake right as curtain lifts so 100% settles by detach
      tl.call(fireReveal, null, liftAt + 0.12);
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, firePart, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="silent-curtain"
      role="presentation"
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden bg-[#0A0A0B] select-none"
    >
      {/* Centered Twin-Bar Geometric Emblem + Quiet Bengali Wordmark */}
      <div className="flex flex-col items-center">
        <div
          data-intro-emblem
          aria-hidden="true"
          className="flex flex-col items-center gap-2.5"
        >
          <span
            data-intro-bar-top
            className="ml-5 block h-2.5 w-11 -skew-x-[18deg] bg-[#E7E5E0] sm:h-3 sm:w-12"
          />
          <span
            data-intro-bar-bottom
            className="-ml-5 block h-2.5 w-11 -skew-x-[18deg] bg-[#E7E5E0] sm:h-3 sm:w-12"
          />
        </div>

        <div className="mt-6 overflow-hidden pb-1">
          <span
            data-intro-bengali
            className="block pb-0.5 text-sm leading-[1.35] font-medium tracking-[0.06em] text-[#FAF9F6]/80 sm:text-base"
            style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            বাংলাদেশ
          </span>
        </div>
      </div>

      {/* Subtle Bottom-Right Skip Control */}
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
