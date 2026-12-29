import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';

/**
 * 3.75-second Zero-Cut 2.39:1 Anamorphic Film Intro (`z-[95]`):
 * Transparent overlay mounted directly above the Hero's continuous live `<video>` stage.
 * - Phase 1 (0.00s -> 1.30s): Solid matte-black anamorphic letterbox bars (`15vh` desktop)
 *   frame the living aerial footage as vertical aperture shutters open cleanly from center.
 * - Phase 2 (1.05s -> 2.55s): Pure film title card over live footage (`A VISUAL ARCHIVE` /
 *   `BANGLADESH` breathing `0.18em -> 0.10em` / `বাংলাদেশ`).
 * - Phase 3 (2.55s -> 3.75s): Title lifts and dissolves; matte-black bars retract smoothly
 *   off-screen (`yPercent: -100` / `100`, `expo.inOut`), handing momentum (`-=0.45`) directly
 *   to the Navbar and Hero headline over the exact same uninterrupted video.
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
  const apertureFiredRef = useRef(false);
  const partFiredRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);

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

  // Presenter Replay (`Shift + I`) without page reload
  useEffect(() => {
    const onReplay = () => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      tlRef.current?.kill();
      tlRef.current = null;
      exitedRef.current = false;
      apertureFiredRef.current = false;
      partFiredRef.current = false;
      revealFiredRef.current = false;
      handoffFiredRef.current = false;

      window.__dbIntroState = 'playing';
      window.__dbIntroParting = false;
      window.__dbIntroRevealed = false;
      window.__dbIntroDone = false;
      document.documentElement.setAttribute('data-intro-active', 'true');

      setScrollLocked(true);
      setReadyToPlay(true);
      setVisible(true);
      setReplayNonce((n) => n + 1);
    };

    window.addEventListener('db:intro-replay', onReplay);
    return () => window.removeEventListener('db:intro-replay', onReplay);
  }, []);

  useEffect(() => {
    if (!visible) fireHandoff();
  }, [visible, fireHandoff]);

  // Hard 5.8s failsafe guarantees Lenis & body scroll always unlock
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5800);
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

    const barTop = root.querySelector('[data-intro-bar-top]');
    const barBottom = root.querySelector('[data-intro-bar-bottom]');
    const shutterTop = root.querySelector('[data-intro-aperture-top]');
    const shutterBottom = root.querySelector('[data-intro-aperture-bottom]');
    const titleWrap = root.querySelector('[data-intro-title-card]');
    const scrim = root.querySelector('[data-intro-scrim]');
    const skipBtn = root.querySelector('[data-intro-skip]');

    firePart();
    fireReveal();

    gsap.timeline({ onComplete: finishIntro })
      .to([titleWrap, scrim, skipBtn], { opacity: 0, duration: 0.18, ease: 'power2.out' }, 0)
      .to([shutterTop, shutterBottom], { scaleY: 0, duration: 0.25, ease: 'power3.out' }, 0)
      .to(barTop, { yPercent: -100, duration: 0.35, ease: 'power3.inOut' }, 0)
      .to(barBottom, { yPercent: 100, duration: 0.35, ease: 'power3.inOut' }, 0);
  }, [firePart, fireReveal, finishIntro]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleSkip]);

  // Brief fonts pre-guard (capped at 600ms) so film title renders crisply immediately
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
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 600);
    });

    Promise.race([fontsReady, capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;
      setReadyToPlay(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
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

  // Exact 3.75s 2.39:1 Anamorphic Cinema Master Timeline
  useLayoutEffect(() => {
    if (!visible || !readyToPlay || !rootRef.current) return undefined;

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
      const titleCard = root.querySelector('[data-intro-title-card]');
      const lines = root.querySelectorAll('[data-intro-line]');
      const titleEl = root.querySelector('[data-intro-title]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      const t0 = replayNonce > 0 ? 0.14 : 0;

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

      /* PHASE 1 — 2.39:1 Anamorphic Cinema Aperture Open (0.00s -> 1.30s) */
      tl.call(fireAperture, null, t0);

      tl.to(
        [shutterTop, shutterBottom],
        {
          scaleY: 0,
          duration: 0.95,
          ease: 'power4.inOut',
          force3D: true,
        },
        t0 + 0.05
      );

      tl.to(
        scrim,
        {
          opacity: 1,
          duration: 0.75,
          ease: 'power2.out',
        },
        t0 + 0.35
      );

      /* PHASE 2 — Film Title Card Over Living Footage (1.05s -> 2.55s) */
      tl.to(
        lines,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.08,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 1.05
      );

      tl.to(
        titleEl,
        {
          letterSpacing: '0.10em',
          duration: 1.3,
          ease: 'power2.out',
        },
        t0 + 1.1
      );

      /* PHASE 3 — Letterbox Retract into Zero-Cut Live Video Hero (2.55s -> 3.75s) */
      tl.to(
        [titleCard, scrim, skipBtn],
        {
          y: -14,
          opacity: 0,
          duration: 0.45,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 2.55
      );

      const retractAt = t0 + 2.75;
      const retractDuration = 1.0;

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

      // Momentum handoff ("-=0.45") directly into the live Hero over the continuing video
      tl.call(fireReveal, null, retractAt + retractDuration - 0.45);
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, fireAperture, firePart, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="anamorphic-cinema"
      role="presentation"
      className="pointer-events-auto fixed inset-0 z-[95] overflow-hidden select-none"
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
        <div className="overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <p
            data-intro-line
            className="font-sans text-[11px] font-medium leading-[1.15] tracking-[0.32em] text-[#F5F5F4]/75 uppercase will-change-transform"
          >
            A VISUAL ARCHIVE
          </p>
        </div>

        <div className="mt-3 overflow-hidden pb-[0.16em] -mb-[0.16em] sm:mt-4">
          <p
            data-intro-line
            data-intro-title
            className="font-display leading-[1.15] font-semibold tracking-[0.18em] text-[#F5F5F4] uppercase will-change-transform"
            style={{ fontSize: 'clamp(2.4rem, 7.2vw, 6.4rem)' }}
          >
            BANGLADESH
          </p>
        </div>

        <div className="mt-2.5 overflow-hidden pb-[0.22em] -mb-[0.22em] sm:mt-3.5">
          <p
            data-intro-line
            className="text-lg leading-[1.35] font-medium tracking-[0.08em] text-[#F5F5F4]/85 will-change-transform sm:text-xl md:text-2xl"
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
