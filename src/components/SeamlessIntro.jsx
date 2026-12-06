import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

// 4 Contact Sheet spots cycling across Bangladesh's chapters (Hills -> Sea -> Forest -> Heritage)
const CONTACT_SHEET_IDS = [
  'nafakhum-waterfall',
  'coxs-bazar',
  'sundarbans',
  'paharpur-buddhist-vihara',
];

const HERO_SPOT_ID = 'sajek-valley';

function resolveHeroImageUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function getMorphFrameLayout(viewportW, viewportH, heroMediaRect) {
  const isMobile = viewportW < 768;

  // Beat 1 & 2 centered editorial contact-sheet frame
  const startW = isMobile ? Math.min(viewportW * 0.74, 296) : Math.min(viewportW * 0.44, 560);
  const startH = isMobile ? startW * (5 / 4) : startW * (10 / 16);
  const startLeft = (viewportW - startW) * 0.5;
  const startTop = (viewportH - startH) * (isMobile ? 0.46 : 0.47);

  // Beat 3 exact Page 1 hero media destination bounds
  let endRect;
  if (heroMediaRect && heroMediaRect.width > 40 && heroMediaRect.height > 40) {
    endRect = {
      left: heroMediaRect.left,
      top: heroMediaRect.top,
      width: heroMediaRect.width,
      height: heroMediaRect.height,
    };
  } else if (isMobile) {
    endRect = {
      left: 0,
      top: 0,
      width: viewportW,
      height: viewportH * 0.88,
    };
  } else {
    const ratio = viewportW >= 1024 ? 0.66 : 0.72;
    const width = viewportW * ratio;
    endRect = {
      left: viewportW - width,
      top: 0,
      width,
      height: viewportH,
    };
  }

  return { isMobile, startLeft, startTop, startW, startH, endRect };
}

/**
 * 3-Beat Shared-Element Aperture Morph Intro (`z-[95]`, ~2.45s):
 * - Beat 1 (0.0s -> 1.3s): Editorial Contact Sheet cycling 4 icons (Hills, Sea, Forest, Heritage)
 *   inside a crisp 1px framed aperture alongside a restrained tabular-nums counter (00 -> 100).
 * - Beat 2 (1.3s -> 1.56s): Locks Page 1's exact Sajek Valley sunrise photograph inside the frame
 *   and fades out the readout/caption (`y: -8, opacity: 0`).
 * - Beat 3 (1.56s -> 2.45s): Smoothly expands the frame (`power4.inOut`, `0.85s`) with inner lens
 *   counter-scale (`1.12 -> 1.0`) directly into Page 1's Hero media geometry while overlapping the
 *   Hero headline + Navbar entrance (`"-=0.45"`). Zero hard cut, zero flash, zero scroll lock leaks.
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
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);

  useScrollLock(visible && scrollLocked);

  const { contactUrls, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const isSmallViewport = typeof window !== 'undefined' && window.innerWidth < 768;
    const variant = isSmallViewport ? 'card' : 'full';

    const sheets = CONTACT_SHEET_IDS.map((id) => byId[id])
      .filter(Boolean)
      .map((spot) => getImageSrc(spot.images?.cover ?? '', isSmallViewport ? 'card' : 'full'));

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroImageUrl(heroSpot), variant);

    return {
      contactUrls: sheets,
      heroUrl: resolvedHero,
      imageVariant: variant,
    };
  }, []);

  // Preload Guard: decode Page 1 Hero photograph immediately on mount
  useEffect(() => {
    if (!heroUrl) return undefined;
    const heroPreload = new Image();
    heroPreload.decoding = 'async';
    heroPreload.fetchPriority = 'high';
    heroPreload.src = heroUrl;
    heroPreload.decode?.().catch(() => {});

    contactUrls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
    return undefined;
  }, [heroUrl, contactUrls]);

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
    // Dispatch on microtask so listeners run after GSAP clears _context (never captured in intro ctx.revert)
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
    fireHandoff();
    queueMicrotask(() => {
      setVisible(false);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireHandoff]);

  // If reduced motion bypassed intro on mount, emit reveal & handoff events cleanly
  useEffect(() => {
    if (!visible) {
      fireHandoff();
    }
  }, [visible, fireHandoff]);

  // Wall-clock failsafe (3.6s) guarantees scroll always unlocks even if a tab is backgrounded
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 3600);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, finishIntro]);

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
      duration: 0.24,
      ease: 'power2.out',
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

  // Main 3-Beat GSAP Aperture Morph Timeline
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;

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

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const backdrop = root.querySelector('[data-intro-backdrop]');
      const desktopVignettes = root.querySelector('[data-intro-desktop-vignettes]');
      const frame = root.querySelector('[data-intro-frame]');
      const borderEl = root.querySelector('[data-intro-frame-border]');
      const contactSlides = root.querySelectorAll('[data-intro-contact-slide]');
      const contactImgs = root.querySelectorAll('[data-intro-contact-img]');
      const heroSlide = root.querySelector('[data-intro-hero-slide]');
      const heroImg = root.querySelector('[data-intro-hero-img]');
      const desktopMaskFade = root.querySelector('[data-intro-desktop-fade]');
      const mobileGradient = root.querySelector('[data-intro-mobile-gradient]');
      const metaBar = root.querySelector('[data-intro-meta]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const vw = window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const heroTargetSelector =
        vw < 768 ? '[data-reel-mobile-hero-media]' : '[data-reel-desktop-hero-media]';
      const heroMediaRect = document.querySelector(heroTargetSelector)?.getBoundingClientRect() ?? null;

      const { isMobile, startLeft, startTop, startW, startH, endRect } = getMorphFrameLayout(
        vw,
        vh,
        heroMediaRect
      );

      // Initial deterministic setup
      gsap.set(root, { opacity: 1 });
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(desktopVignettes, { opacity: 0 });
      gsap.set(frame, {
        left: startLeft,
        top: startTop,
        width: startW,
        height: startH,
        borderRadius: 12,
        opacity: 0,
        scale: 0.96,
      });
      gsap.set(borderEl, { opacity: 1 });
      gsap.set(contactSlides, { opacity: 0 });
      gsap.set(heroSlide, { opacity: 0 });
      gsap.set(heroImg, { scale: 1.12, opacity: 1 });
      gsap.set([desktopMaskFade, mobileGradient], { opacity: 0 });
      gsap.set(metaBar, {
        left: startLeft,
        top: startTop + startH + 14,
        width: startW,
        opacity: 0,
        y: 8,
      });
      if (countRef.current) countRef.current.textContent = '00';

      const counterState = { value: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      /* =====================================================================
         BEAT 1 (0.0s -> 1.3s): Editorial Contact Sheet & 00 -> 100 Readout
         ===================================================================== */
      tl.to(frame, { opacity: 1, scale: 1, duration: 0.28, ease: 'power3.out' }, 0);
      tl.to(metaBar, { opacity: 1, y: 0, duration: 0.26, ease: 'power3.out' }, 0.04);

      tl.to(
        counterState,
        {
          value: 100,
          duration: 1.18,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (countRef.current) {
              countRef.current.textContent = String(Math.round(counterState.value)).padStart(2, '0');
            }
          },
        },
        0.06
      );

      const cutStep = 0.22;
      contactSlides.forEach((slide, idx) => {
        const at = 0.12 + idx * cutStep;
        if (idx > 0) tl.set(contactSlides[idx - 1], { opacity: 0 }, at);
        tl.set(slide, { opacity: 1 }, at);
        if (contactImgs[idx]) {
          tl.fromTo(
            contactImgs[idx],
            { scale: 1.08 },
            { scale: 1.0, duration: cutStep + 0.08, ease: 'power2.out' },
            at
          );
        }
      });

      /* =====================================================================
         BEAT 2 (1.3s -> 1.56s): Lock Page 1 Hero Image & Clear Chrome
         ===================================================================== */
      if (contactSlides.length > 0) {
        tl.set(contactSlides[contactSlides.length - 1], { opacity: 0 }, 1.2);
      }
      tl.set(heroSlide, { opacity: 1 }, 1.2);

      tl.to(metaBar, { y: -8, opacity: 0, duration: 0.25, ease: 'power2.in' }, 1.3);
      tl.to(borderEl, { opacity: 0, duration: 0.22, ease: 'power2.in' }, 1.32);

      /* =====================================================================
         BEAT 3 (1.56s -> 2.41s): Seamless Shared-Element Morph into Page 1
         ===================================================================== */
      tl.to(
        frame,
        {
          left: endRect.left,
          top: endRect.top,
          width: endRect.width,
          height: endRect.height,
          borderRadius: 0,
          duration: 0.85,
          ease: 'power4.inOut',
        },
        1.56
      );

      tl.to(
        heroImg,
        {
          scale: 1.0,
          opacity: isMobile ? 0.55 : 1,
          duration: 0.85,
          ease: 'power4.inOut',
        },
        1.56
      );

      if (isMobile) {
        tl.to(mobileGradient, { opacity: 1, duration: 0.65, ease: 'power2.out' }, 1.66);
      } else {
        tl.to(desktopMaskFade, { opacity: 1, duration: 0.68, ease: 'power2.out' }, 1.66);
        tl.to(desktopVignettes, { opacity: 1, duration: 0.68, ease: 'power2.out' }, 1.66);
      }

      // Overlap Page 1 Hero headline + Navbar entrance directly into morph settle ("-=0.45")
      const morphEndLabel = 1.56 + 0.85;
      const overlapAt = morphEndLabel - 0.45; // 1.96s

      tl.call(fireReveal, null, overlapAt);
      // Fade backdrop & vignette scrim as Page 1 & Navbar emerge
      tl.to(skipBtn, { opacity: 0, duration: 0.18, ease: 'power2.out' }, overlapAt);
      tl.to(backdrop, { opacity: 0, duration: 0.34, ease: 'power2.out' }, overlapAt);

      // Once morph frame aligns with Page 1's identical hero surface, dissolve overlay cleanly
      tl.to(root, { opacity: 0, duration: 0.18, ease: 'power1.out' }, morphEndLabel - 0.16);
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-variant={imageVariant}
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden select-none"
    >
      {/* Obsidian Stage Backdrop matched identically to ReelCinemaStage `#040507` */}
      <div
        data-intro-backdrop
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#040507]"
      />

      {/* Desktop Vignettes matching ReelCinemaStage Layer 3 seamlessly during morph handoff */}
      <div data-intro-desktop-vignettes aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(4, 5, 7, 0.72) 0%, rgba(4, 5, 7, 0.16) 36%, rgba(4, 5, 7, 0.28) 68%, rgba(4, 5, 7, 0.92) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 72% at 50% 50%, rgba(4, 5, 7, 0) 32%, rgba(4, 5, 7, 0.68) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(50% 48% at 24% 52%, rgba(245, 158, 11, 0.16), transparent 72%)',
          }}
        />
      </div>

      {/* Centered Aperture Frame -> Morphs Edge-to-Edge into Page 1 Hero Photo */}
      <div
        data-intro-frame
        aria-hidden="true"
        className="pointer-events-none absolute overflow-hidden bg-[#040507]"
      >
        {contactUrls.map((src, idx) => (
          <div key={`intro-sheet-${CONTACT_SHEET_IDS[idx]}`} data-intro-contact-slide className="absolute inset-0">
            <img
              data-intro-contact-img
              src={src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center will-change-transform"
            />
          </div>
        ))}

        {/* 5th / Hero Lock Frame: Exact Page 1 Sajek Valley Sunrise Photograph */}
        <div data-intro-hero-slide className="absolute inset-0">
          <img
            data-intro-hero-img
            src={heroUrl}
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="h-full w-full object-cover object-center will-change-transform"
          />

          {/* Desktop left-edge feather matching ReelCinemaStage's horizontal fade mask */}
          <div
            data-intro-desktop-fade
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to left, rgba(4, 5, 7, 0) 36%, rgba(4, 5, 7, 0.42) 66%, rgba(4, 5, 7, 1) 94%)',
            }}
          />

          {/* Mobile darkening gradient matching ReelCinemaStage mobile Act 01 */}
          <div
            data-intro-mobile-gradient
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(4, 5, 7, 0.8) 0%, rgba(4, 5, 7, 0.45) 45%, rgba(4, 5, 7, 0.96) 100%)',
            }}
          />
        </div>

        {/* Crisp 1px Architectural Hairline Border */}
        <div
          data-intro-frame-border
          className="pointer-events-none absolute inset-0 rounded-[inherit] border border-white/15"
        />
      </div>

      {/* Beat 1 & 2 Quiet Editorial Caption + Tabular Progress Counter */}
      <div
        data-intro-meta
        aria-hidden="true"
        className="pointer-events-none absolute z-20 flex items-center justify-between gap-4 px-0.5 text-white"
      >
        <span className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
          BANGLADESH · 48 PLACES
        </span>

        <span
          ref={countRef}
          data-intro-counter
          className="font-mono text-xs font-medium tracking-[0.14em] text-stone-100 tabular-nums sm:text-sm"
        >
          00
        </span>
      </div>

      {/* Quiet Bottom-Right Skip Control */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-5 bottom-5 z-30 rounded-lg px-3 py-1.5 font-mono text-[11px] font-medium tracking-[0.16em] text-white uppercase opacity-40 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-8 sm:bottom-7"
      >
        Skip
      </button>
    </div>
  );
}
