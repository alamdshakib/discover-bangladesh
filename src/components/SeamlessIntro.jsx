import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';
import { getImageSrc } from '@utils';

const HERO_SPOT_ID = 'sajek-valley';
const CONTACT_SHEET_IDS = ['coxs-bazar', 'sundarbans', 'paharpur-buddhist-vihara'];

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

function computePlateBounds(vw, vh) {
  const isDesktop = vw >= 768;
  let plateW = isDesktop
    ? Math.min(420, Math.max(300, Math.round(vw * 0.28)))
    : Math.min(300, Math.max(210, Math.round(vw * 0.62)));
  let plateH = Math.round(plateW * 1.25);

  const maxH = isDesktop ? Math.round(vh * 0.72) : Math.round(vh * 0.56);
  if (plateH > maxH) {
    plateH = maxH;
    plateW = Math.round(plateH / 1.25);
  }

  const insetX = Math.max(0, Number(((vw - plateW) / 2).toFixed(1)));
  const insetY = Math.max(0, Number(((vh - plateH) / 2).toFixed(1)));
  const bottomStart = Math.max(insetY, Number((vh - insetY).toFixed(1)));

  return { vw, vh, plateW, plateH, insetX, insetY, bottomStart, isDesktop };
}

/**
 * Museum-Grade "Editorial Gallery Plate" Opening Intro (~1.9s total, `#0E0E0E`):
 * - Strictly ONLY two visual elements: one sharp-edged centered photographic plate (`rounded-none`)
 *   and flanking split typography (`DISCOVER` / `BANGLADESH`).
 * - Beat 1 (0.00s -> 0.95s): Plate unveils from its bottom edge (`clip-path: inset`, `power4.inOut`)
 *   while flanking words rise from masked baselines (`expo.out`), cycling 3 high-contrast contact-sheet
 *   frames via crisp instant hard cuts (`0.16s`) onto the exact Page 1 Hero photograph.
 * - Beat 2 (0.95s -> 1.90s): Flanking words glide gently outward as the plate expands seamlessly
 *   edge-to-edge (`expo.inOut`), counter-scaling the Hero photo (`1.12 -> 1.04`) and handing
 *   momentum (`-=0.40`) straight into the live Navbar and Hero underneath.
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

  const frames = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const variant = viewport.w < 768 ? 'card' : 'full';
    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const heroUrl = getImageSrc(resolveHeroUrl(heroSpot), variant);

    const contactUrls = CONTACT_SHEET_IDS.map((id) => {
      const sp = byId[id] ?? spotsData[0];
      return getImageSrc(sp?.images?.cover ?? '', variant);
    });

    return {
      urls: [...contactUrls, heroUrl],
      heroUrl,
    };
  }, [viewport.w]);

  const bounds = useMemo(() => computePlateBounds(viewport.w, viewport.h), [viewport.w, viewport.h]);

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

  // Safety failsafe guarantees Lenis always unlocks even on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 3800);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, replayNonce, finishIntro]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        tlRef.current?.kill();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, finishIntro]);

  // Pre-Decode Guard: fonts + Hero photo + 3 contact-sheet frames (capped at 750ms)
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
    const imagesReady = Promise.all(
      frames.urls.map((src, idx) => decodeImage(src, { highPriority: idx === frames.urls.length - 1 }))
    );
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 750);
    });

    Promise.race([Promise.all([fontsReady, imagesReady]), capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;
      setReadyToPlay(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [visible, frames.urls, finishIntro]);

  // Initial resting geometry before timeline ticks
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const plate = root.querySelector('[data-intro-plate]');
      const photoStage = root.querySelector('[data-intro-photo-stage]');
      const vignette = root.querySelector('[data-intro-vignette]');
      const frameEls = root.querySelectorAll('[data-intro-frame]');
      const wordLeft = root.querySelectorAll('[data-intro-word-left]');
      const wordRight = root.querySelectorAll('[data-intro-word-right]');

      gsap.set(root, { opacity: replayNonce > 0 ? 0 : 1, force3D: true });
      gsap.set(photoStage, { scale: 1.12, force3D: true });
      gsap.set(vignette, { opacity: 0.25 });
      gsap.set(wordLeft, { x: 0, yPercent: 105, opacity: 0, force3D: true });
      gsap.set(wordRight, { x: 0, yPercent: 105, opacity: 0, force3D: true });

      frameEls.forEach((el, idx) => {
        gsap.set(el, { opacity: idx === 0 ? 1 : 0 });
      });

      if (plate) {
        plate.style.clipPath = `inset(${bounds.bottomStart}px ${bounds.insetX}px ${bounds.insetY}px ${bounds.insetX}px)`;
      }
    }, rootRef);
    return () => ctx.revert();
  }, [visible, replayNonce, bounds]);

  // ~1.9s Editorial Gallery Plate Master Choreography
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
      const plate = root.querySelector('[data-intro-plate]');
      const photoStage = root.querySelector('[data-intro-photo-stage]');
      const vignette = root.querySelector('[data-intro-vignette]');
      const frameEls = Array.from(root.querySelectorAll('[data-intro-frame]'));
      const wordLeft = root.querySelectorAll('[data-intro-word-left]');
      const wordRight = root.querySelectorAll('[data-intro-word-right]');

      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      const t0 = replayNonce > 0 ? 0.14 : 0;

      if (replayNonce > 0) {
        tl.to(root, { opacity: 1, duration: 0.14, ease: 'power2.out', force3D: true }, 0);
        tl.call(
          () => {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            ScrollTrigger.refresh();
          },
          null,
          0.13
        );
      }

      /* BEAT 1 — Sharp Gallery Plate & Film-Contact Cuts (0.00s -> 0.95s) */
      if (plate) {
        const clipProxy = {
          top: bounds.bottomStart,
          right: bounds.insetX,
          bottom: bounds.insetY,
          left: bounds.insetX,
        };
        const applyClip = () => {
          if (clipProxy.top <= 0.1 && clipProxy.right <= 0.1 && clipProxy.bottom <= 0.1 && clipProxy.left <= 0.1) {
            plate.style.clipPath = 'none';
          } else {
            plate.style.clipPath = `inset(${clipProxy.top.toFixed(1)}px ${clipProxy.right.toFixed(1)}px ${clipProxy.bottom.toFixed(1)}px ${clipProxy.left.toFixed(1)}px)`;
          }
        };

        tl.to(
          clipProxy,
          {
            top: bounds.insetY,
            duration: 0.65,
            ease: 'power4.inOut',
            onUpdate: applyClip,
          },
          t0
        );

        /* BEAT 2 — Seamless Weighted Expansion into Live Hero (0.95s -> 1.90s) */
        tl.to(
          clipProxy,
          {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            duration: 0.95,
            ease: 'expo.inOut',
            onUpdate: applyClip,
          },
          t0 + 0.95
        );
      }

      // Flanking split typography mask-rise
      tl.to(
        [...wordLeft, ...wordRight],
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.62,
          stagger: 0.06,
          ease: 'expo.out',
          force3D: true,
        },
        t0 + 0.06
      );

      // Instant editorial contact-sheet hard cuts (0.16s each) locking on Frame 4 (Hero)
      const cutTimes = [t0 + 0.38, t0 + 0.54, t0 + 0.70];
      cutTimes.forEach((time, idx) => {
        const prevFrame = frameEls[idx];
        const nextFrame = frameEls[idx + 1];
        if (prevFrame && nextFrame) {
          tl.set(prevFrame, { opacity: 0 }, time);
          tl.set(nextFrame, { opacity: 1 }, time);
        }
      });

      // Flanking words glide softly outward as plate expands edge-to-edge
      tl.to(
        wordLeft,
        {
          x: -36,
          opacity: 0,
          duration: 0.45,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 0.95
      );
      tl.to(
        wordRight,
        {
          x: 36,
          opacity: 0,
          duration: 0.45,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 0.95
      );

      // Counter-scale Hero photograph (1.12 -> 1.04) matching ReelCinemaStage's exact resting scale
      tl.to(
        photoStage,
        {
          scale: 1.04,
          duration: 0.95,
          ease: 'expo.inOut',
          force3D: true,
        },
        t0 + 0.95
      );

      tl.to(
        vignette,
        {
          opacity: 1,
          duration: 0.75,
          ease: 'power2.out',
        },
        t0 + 1.05
      );

      // Invisible handoff ("-=0.40") directly into expansion tail
      tl.call(fireReveal, null, t0 + 1.50);

      // Clean pixel-aligned fade out revealing live Page 1 Hero underneath
      tl.to(
        root,
        {
          opacity: 0,
          duration: 0.15,
          ease: 'power2.out',
          force3D: true,
        },
        t0 + 1.88
      );
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, bounds, fireReveal, finishIntro]);

  if (!visible) return null;

  const sideTextStyle = {
    fontSize: 'clamp(1.25rem, 2.35vw, 2.15rem)',
  };

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="editorial-gallery-plate"
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#0E0E0E] select-none"
    >
      {/* Element 1: Sharp-Edged Centered Architectural Photographic Plate */}
      <div
        data-intro-plate
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden rounded-none will-change-[clip-path]"
        style={{
          clipPath: `inset(${bounds.bottomStart}px ${bounds.insetX}px ${bounds.insetY}px ${bounds.insetX}px)`,
        }}
      >
        <div className="relative h-full w-full md:absolute md:-inset-4">
          <div data-intro-photo-stage className="relative h-full w-full will-change-transform">
            {frames.urls.map((src, idx) => (
              <img
                key={`${idx}-${src}`}
                data-intro-frame={idx}
                src={src}
                alt=""
                loading="eager"
                fetchPriority={idx === frames.urls.length - 1 ? 'high' : 'auto'}
                decoding="sync"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover object-center"
                style={{ opacity: idx === 0 ? 1 : 0 }}
              />
            ))}

            {/* Exact 2-layer Hero dark vignette stack from ReelCinemaStage */}
            <div data-intro-vignette className="pointer-events-none absolute inset-0">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(10, 10, 11, 0.62) 0%, rgba(10, 10, 11, 0.34) 42%, rgba(10, 10, 11, 0.48) 72%, rgba(10, 10, 11, 0.90) 100%)',
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0.14) 30%, rgba(10, 10, 11, 0.72) 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Element 2: Flanking Split Typography (ONLY two words, pure negative space) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] hidden md:block"
      >
        <div
          className="fixed top-1/2 -translate-y-1/2 overflow-hidden pb-[0.16em] -mb-[0.16em] pr-8 lg:pr-12"
          style={{ right: `${bounds.insetX + bounds.plateW}px` }}
        >
          <span
            data-intro-word-left
            className="block font-display leading-[1.15] font-medium tracking-[-0.02em] text-[#F5F5F4] uppercase will-change-transform"
            style={sideTextStyle}
          >
            DISCOVER
          </span>
        </div>

        <div
          className="fixed top-1/2 -translate-y-1/2 overflow-hidden pb-[0.16em] -mb-[0.16em] pl-8 lg:pl-12"
          style={{ left: `${bounds.insetX + bounds.plateW}px` }}
        >
          <span
            data-intro-word-right
            className="block font-display leading-[1.15] font-medium tracking-[-0.02em] text-[#F5F5F4] uppercase will-change-transform"
            style={sideTextStyle}
          >
            BANGLADESH
          </span>
        </div>
      </div>

      {/* Mobile stacking (< 768px): centered above & below the sharp 4:5 plate */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] flex flex-col items-center justify-between px-6 md:hidden"
        style={{ paddingTop: `${Math.max(24, bounds.insetY - 46)}px`, paddingBottom: `${Math.max(24, bounds.insetY - 46)}px` }}
      >
        <div className="overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <span
            data-intro-word-left
            className="block font-display text-2xl leading-[1.15] font-medium tracking-[-0.02em] text-[#F5F5F4] uppercase will-change-transform"
          >
            DISCOVER
          </span>
        </div>

        <div className="overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <span
            data-intro-word-right
            className="block font-display text-2xl leading-[1.15] font-medium tracking-[-0.02em] text-[#F5F5F4] uppercase will-change-transform"
          >
            BANGLADESH
          </span>
        </div>
      </div>
    </div>
  );
}
