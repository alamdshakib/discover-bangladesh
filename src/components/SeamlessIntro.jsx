import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';

function waitForActiveHeroVideoReady() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { promise: Promise.resolve(), cancel: () => {} };
  }
  const isDesktop = window.innerWidth >= 768;
  const video = document.querySelector(
    isDesktop ? '[data-hero-cinema-video]' : '[data-hero-cinema-video-mobile]'
  );
  if (!video || video.readyState >= 2) {
    return { promise: Promise.resolve(), cancel: () => {} };
  }

  let settled = false;
  let cleanup = () => {};
  const promise = new Promise((resolve) => {
    const done = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    cleanup = () => {
      video.removeEventListener('loadeddata', done);
      video.removeEventListener('canplay', done);
      video.removeEventListener('error', done);
    };
    video.addEventListener('loadeddata', done, { once: true });
    video.addEventListener('canplay', done, { once: true });
    video.addEventListener('error', done, { once: true });
  });

  return { promise, cancel: cleanup };
}

/**
 * ~3.4s Zero-Cut 2.39:1 Anamorphic Film Intro (`z-[90]`):
 * Transparent overlay mounted directly above the Hero's continuous live `<video>` stage.
 * - Pre-guard: waits for `document.fonts.ready` + active Hero `<video>` `readyState >= 2`
 *   (capped at 900ms with automatic Ken Burns poster fallback).
 * - Phase 1 (0.00s -> 1.15s): Solid matte-black anamorphic letterbox bars (`15vh` desktop)
 *   frame the living footage as vertical aperture shutters open cleanly from center (`power4.inOut`),
 *   paired with an optical exposure lift (`opacity: 0.65 -> 1`, `scale: 1.08 -> 1.02`).
 * - Phase 2 (0.90s -> 2.25s): Film title card (`A VISUAL ARCHIVE` / `BANGLADESH` breathing
 *   `0.18em -> 0.10em` / `বাংলাদেশ`). Zero counters, progress bars, coordinates, or AI-slop.
 * - Phase 3 (2.25s -> 3.40s): Clean upward mask exhale on title lines; letterbox bars retract
 *   smoothly off-screen (`yPercent: -100` / `+100`, `expo.inOut`), handing momentum (`-=0.45`)
 *   directly into Navbar + Hero over the exact same uninterrupted live video.
 */
export function SeamlessIntro({ onIntroStart, onIntroComplete }) {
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
  const apertureFiredRef = useRef(false);
  const partFiredRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const skippingRef = useRef(false);

  useScrollLock(visible && scrollLocked);

  // Mark <html> synchronously before paint while the full-bleed 2.39:1 intro is active
  useLayoutEffect(() => {
    if (!visible) return undefined;
    document.documentElement.setAttribute('data-intro-active', 'true');
    return () => {
      document.documentElement.removeAttribute('data-intro-active');
    };
  }, [visible]);

  const fireAperture = useCallback(() => {
    if (apertureFiredRef.current) return;
    apertureFiredRef.current = true;
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-aperture'));
    });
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
    document.documentElement.removeAttribute('data-intro-active');
    onIntroComplete?.();
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-done'));
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireReveal, onIntroComplete]);

  const finishIntro = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    fireHandoff();
    setVisible(false);
    window.requestAnimationFrame(() => ScrollTrigger.refresh());
  }, [fireHandoff]);

  // Presenter Replay (`Shift + I`) cleanly from anywhere on the page
  useEffect(() => {
    const onReplay = () => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      tlRef.current?.kill();
      tlRef.current = null;
      exitedRef.current = false;
      skippingRef.current = false;
      apertureFiredRef.current = false;
      partFiredRef.current = false;
      revealFiredRef.current = false;
      handoffFiredRef.current = false;

      window.__dbIntroState = 'playing';
      window.__dbIntroParting = false;
      window.__dbIntroRevealed = false;
      window.__dbIntroDone = false;
      document.documentElement.setAttribute('data-intro-active', 'true');
      onIntroStart?.();

      setScrollLocked(true);
      setReadyToPlay(true);
      setVisible(true);
      setReplayNonce((n) => n + 1);
    };

    window.addEventListener('db:intro-replay', onReplay);
    return () => window.removeEventListener('db:intro-replay', onReplay);
  }, [onIntroStart]);

  useEffect(() => {
    if (!visible) fireHandoff();
  }, [visible, fireHandoff]);

  // Hard 5.4s failsafe guarantees Lenis & body scroll always unlock
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5400);
    return () => {
      window.clearTimeout(failsafeId);
    };
  }, [visible, replayNonce, finishIntro]);

  const handleSkip = useCallback(() => {
    if (exitedRef.current || skippingRef.current) return;
    skippingRef.current = true;
    tlRef.current?.kill();

    const root = rootRef.current;
    if (!root || window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return;
    }

    const barTop = root.querySelector('[data-intro-bar-top]');
    const barBottom = root.querySelector('[data-intro-bar-bottom]');
    const shutterTop = root.querySelector('[data-intro-aperture-top]');
    const shutterBottom = root.querySelector('[data-intro-aperture-bottom]');
    const lines = root.querySelectorAll('[data-intro-line]');
    const scrim = root.querySelector('[data-intro-scrim]');
    const skipBtn = root.querySelector('[data-intro-skip]');

    firePart();

    const skipTl = gsap.timeline({
      onComplete: () => {
        if (tlRef.current === skipTl) tlRef.current = null;
        finishIntro();
      },
    });
    tlRef.current = skipTl;
    skipTl
      .to([lines, scrim, skipBtn], { opacity: 0, duration: 0.16, ease: 'power2.out' }, 0)
      .to([shutterTop, shutterBottom], { scaleY: 0, duration: 0.22, ease: 'power3.out' }, 0)
      .to(barTop, { yPercent: -100, duration: 0.32, ease: 'power3.inOut' }, 0)
      .to(barBottom, { yPercent: 100, duration: 0.32, ease: 'power3.inOut' }, 0);
  }, [firePart, finishIntro]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleSkip]);

  // Zero-stutter pre-guard: wait for fonts + Hero <video> readyState >= 2 (capped at 900ms)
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
    const videoWait = waitForActiveHeroVideoReady();
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 900);
    });

    Promise.race([Promise.all([fontsReady, videoWait.promise]), capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      videoWait.cancel();
      if (cancelled || exitedRef.current || skippingRef.current) return;
      setReadyToPlay(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      videoWait.cancel();
    };
  }, [visible, finishIntro]);

  // Initial solid matte-black frame before timeline begins
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const barTop = root.querySelector('[data-intro-bar-top]');
      const barBottom = root.querySelector('[data-intro-bar-bottom]');
      const shutterTop = root.querySelector('[data-intro-aperture-top]');
      const shutterBottom = root.querySelector('[data-intro-aperture-bottom]');
      const scrim = root.querySelector('[data-intro-scrim]');
      const lines = root.querySelectorAll('[data-intro-line]');
      const titleEl = root.querySelector('[data-intro-title]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      gsap.set(root, { opacity: 1 });
      gsap.set([barTop, barBottom], { yPercent: 0, force3D: true });
      gsap.set(shutterTop, { scaleY: 1, transformOrigin: '50% 0%', force3D: true });
      gsap.set(shutterBottom, { scaleY: 1, transformOrigin: '50% 100%', force3D: true });
      gsap.set(scrim, { opacity: 0 });
      gsap.set(lines, { yPercent: 108, opacity: 0, force3D: true });
      gsap.set(titleEl, { letterSpacing: '0.18em' });
      gsap.set(skipBtn, { opacity: 0.55, y: 0 });
    }, rootRef);
    return () => ctx.revert();
  }, [visible, replayNonce]);

  // ~3.4s Calibrated 2.39:1 Anamorphic Cinema Master Timeline
  useLayoutEffect(() => {
    if (!visible || !readyToPlay || !rootRef.current || skippingRef.current || exitedRef.current) {
      return undefined;
    }

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    exitedRef.current = false;
    apertureFiredRef.current = false;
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
      const shutterTop = root.querySelector('[data-intro-aperture-top]');
      const shutterBottom = root.querySelector('[data-intro-aperture-bottom]');
      const scrim = root.querySelector('[data-intro-scrim]');
      const lines = root.querySelectorAll('[data-intro-line]');
      const titleEl = root.querySelector('[data-intro-title]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      const t0 = replayNonce > 0 ? 0.12 : 0;

      if (replayNonce > 0) {
        tl.call(
          () => {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            ScrollTrigger.refresh();
          },
          null,
          0.02
        );
      }

      /* PHASE 1 — 2.39:1 Anamorphic Aperture Open (0.00s -> 1.15s) */
      tl.call(fireAperture, null, t0);

      tl.to(
        [shutterTop, shutterBottom],
        {
          scaleY: 0,
          duration: 0.9,
          ease: 'power4.inOut',
          force3D: true,
        },
        t0 + 0.04
      );

      tl.to(
        scrim,
        {
          opacity: 1,
          duration: 0.65,
          ease: 'power2.out',
        },
        t0 + 0.3
      );

      /* PHASE 2 — Film Title Card Over Living Footage (0.90s -> 2.25s) */
      tl.to(
        lines,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.075,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 0.9
      );

      tl.to(
        titleEl,
        {
          letterSpacing: '0.10em',
          duration: 1.25,
          ease: 'power2.out',
        },
        t0 + 0.95
      );

      /* PHASE 3 — Upward Mask Exhale & Letterbox Retract (2.25s -> 3.40s) */
      tl.to(
        lines,
        {
          yPercent: -105,
          opacity: 0,
          duration: 0.4,
          stagger: 0.04,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 2.25
      );

      tl.to(
        [scrim, skipBtn],
        {
          opacity: 0,
          duration: 0.35,
          ease: 'power3.in',
        },
        t0 + 2.28
      );

      const retractAt = t0 + 2.45;
      const retractDuration = 0.95;

      tl.call(firePart, null, retractAt);

      tl.to(
        barTop,
        {
          yPercent: -100,
          duration: retractDuration,
          ease: 'expo.inOut',
          force3D: true,
        },
        retractAt
      );

      tl.to(
        barBottom,
        {
          yPercent: 100,
          duration: retractDuration,
          ease: 'expo.inOut',
          force3D: true,
        },
        retractAt
      );
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, fireAperture, firePart, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="anamorphic-cinema"
      role="presentation"
      className="pointer-events-auto fixed inset-0 z-[90] isolate overflow-hidden select-none"
    >
      {/* Subtle radial center scrim over the live Hero video for crisp film title legibility */}
      <div
        data-intro-scrim
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(ellipse 68% 48% at 50% 50%, rgba(6, 6, 8, 0.56) 0%, rgba(6, 6, 8, 0.24) 60%, rgba(6, 6, 8, 0.08) 100%)',
        }}
      />

      {/* Inner vertical aperture shutter blades (open cleanly from exact 50% centerline outward) */}
      <div
        data-intro-aperture-top
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[2] h-1/2 bg-[#060608] will-change-transform"
      />
      <div
        data-intro-aperture-bottom
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[2] h-1/2 bg-[#060608] will-change-transform"
      />

      {/* Solid matte-black 2.39:1 anamorphic letterbox bars (`15vh` each on desktop) */}
      <div
        data-intro-bar-top
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[3] h-[12vh] bg-[#060608] will-change-transform md:h-[15vh]"
      />
      <div
        data-intro-bar-bottom
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[3] h-[12vh] bg-[#060608] will-change-transform md:h-[15vh]"
      />

      {/* Museum-grade Film Title Card centered in the 2.39:1 window */}
      <div
        data-intro-title-card
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[4] flex flex-col items-center justify-center px-6 text-center will-change-transform"
      >
        <div className="overflow-hidden px-[0.12em] -mx-[0.12em] py-[0.14em] -my-[0.14em]">
          <p
            data-intro-line
            className="font-sans text-[11px] font-medium leading-[1.15] tracking-[0.32em] text-[#F5F5F4]/75 uppercase will-change-transform"
          >
            A VISUAL ARCHIVE
          </p>
        </div>

        <div className="mt-3 overflow-hidden px-[0.12em] -mx-[0.12em] py-[0.14em] -my-[0.14em] sm:mt-4">
          <p
            data-intro-line
            data-intro-title
            className="font-display leading-[1.15] font-semibold tracking-[0.18em] text-[#F5F5F4] uppercase will-change-transform"
            style={{ fontSize: 'clamp(2.4rem, 7.2vw, 6.4rem)' }}
          >
            BANGLADESH
          </p>
        </div>

        <div className="mt-2.5 overflow-hidden px-[0.12em] -mx-[0.12em] py-[0.18em] -my-[0.18em] sm:mt-3.5">
          <p
            data-intro-line
            className="text-lg leading-[1.4] font-medium tracking-normal text-[#F5F5F4]/85 will-change-transform sm:text-xl md:text-2xl"
            style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            বাংলাদেশ
          </p>
        </div>
      </div>

      {/* Quiet bottom-right Skip control nestled in the lower letterbox bar */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        aria-label="Skip intro"
        className="fixed right-5 bottom-[calc(6vh-14px)] z-[5] rounded-md px-2.5 py-1 font-sans text-[11px] font-medium tracking-[0.18em] text-[#F5F5F4] uppercase opacity-55 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 md:bottom-[calc(7.5vh-14px)]"
      >
        Skip
      </button>
    </div>
  );
}
